import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useIntegrationStore } from "@/stores/integration.store";
import MessageTable from "../../components/canned/MessageTable";
import Setting from "../../pages/Setting";
import TemplatesPage from "../../pages/TemplatesPage";
import { whatsappCannedMessageService } from "../../services/whatsapp-canned.service";
import { useCannedMessageStore } from "../../store/canned-message.store";
import { useTemplateListStore } from "../../store/template-list.store";
import { useWhatsAppStore } from "../../store/whatsapp.store";
import { languageLabel, templateTypeLabel } from "../template-display";

// Figma N7 frames: Number & connection, Templates, Saved replies.

const perms = vi.hoisted(() => ({ list: ["whatsapp.view", "whatsapp.edit"] as string[] }));
vi.mock("@/stores", () => ({ useAuthStore: (pick: (s: { accountId: string }) => unknown) => pick({ accountId: "acc1" }) }));
vi.mock("@/stores/account-access.store", () => ({ useAccountAccessStore: (pick: (s: { permissions: string[] }) => unknown) => pick({ permissions: perms.list }) }));
const { toastSuccess } = vi.hoisted(() => ({ toastSuccess: vi.fn() }));
vi.mock("@/services", async (orig) => ({ ...(await orig<object>()), ToastMessageService: class { success = toastSuccess; error = vi.fn(); apiError = vi.fn(); } }));

const account = (platformType: string | null = "CLOUD_API") => ({
  id: "int1",
  data: {
    phoneNumberInfo: { displayPhoneNumber: "+91 79063 51589", verifiedName: "Kyra IT Solutions", platformType },
    businessInfo: { name: "Kyra IT Solutions" },
  },
});

const renderAt = (ui: React.ReactNode) => render(<MemoryRouter>{ui}</MemoryRouter>);

beforeEach(() => {
  perms.list = ["whatsapp.view", "whatsapp.edit"];
  toastSuccess.mockClear();
});

describe("Number & connection", () => {
  const getIntegration = vi.fn();
  const registerPhoneNumber = vi.fn();
  const disconnect = vi.fn();

  beforeEach(() => {
    getIntegration.mockReset().mockResolvedValue({ connected: true });
    registerPhoneNumber.mockReset().mockResolvedValue({ success: true });
    disconnect.mockReset().mockResolvedValue(undefined);
    useIntegrationStore.setState({ integration: account() as never, getIntegration });
    useWhatsAppStore.setState({ registerPhoneNumber, disconnect });
  });

  it("shows a registered number and asks before disconnecting", async () => {
    renderAt(<Setting />);
    expect(screen.getByText("+91 79063 51589")).toBeInTheDocument();
    expect(screen.getByText("Registered and active")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Register number" })).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Disconnect" }));
    const dialog = screen.getByRole("alertdialog");
    expect(dialog).toHaveTextContent("Disconnect WhatsApp now?");
    await userEvent.click(within(dialog).getByRole("button", { name: "Keep connected" }));
    expect(disconnect).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole("button", { name: "Disconnect" }));
    await userEvent.click(screen.getByRole("button", { name: "Yes, disconnect" }));
    expect(disconnect).toHaveBeenCalledWith("acc1", "int1");
  });

  it("registers the number with a 6-digit PIN", async () => {
    useIntegrationStore.setState({ integration: account("NOT_APPLICABLE") as never });
    renderAt(<Setting />);
    expect(screen.getByText("Registration needed")).toBeInTheDocument();

    await userEvent.click(screen.getAllByRole("button", { name: "Register number" })[0]);
    const pin = screen.getByRole("group", { name: "6-digit PIN" });
    const boxes = within(pin).getAllByLabelText(/Digit/);
    expect(boxes).toHaveLength(6);
    expect(boxes[0]).toHaveAttribute("type", "password");

    const submit = screen.getAllByRole("button", { name: "Register" })[0];
    expect(submit).toBeDisabled();
    await userEvent.type(boxes[0], "123456");
    expect(submit).toBeEnabled();
    await userEvent.click(submit);

    await waitFor(() => expect(registerPhoneNumber).toHaveBeenCalledWith({ accountId: "acc1", pin: "123456" }));
    expect(toastSuccess).toHaveBeenCalledWith("WhatsApp number registered");
    expect(getIntegration).toHaveBeenCalledWith("whatsapp", "acc1");
  });

  it("hides register and disconnect from people who can only view", () => {
    perms.list = ["whatsapp.view"];
    useIntegrationStore.setState({ integration: account("NOT_APPLICABLE") as never });
    renderAt(<Setting />);
    expect(screen.getByText("Ask an admin to register it.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Register number" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Disconnect" })).not.toBeInTheDocument();
  });

  it("offers to connect when no number is connected", async () => {
    useIntegrationStore.setState({ integration: null });
    renderAt(<Setting />);
    expect(await screen.findByText("WhatsApp isn't connected to this account")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Connect WhatsApp/ })).toHaveAttribute("href", "/dashboard/settings/whatsapp");
  });

  it("offers a retry when the connection can't be loaded", async () => {
    useIntegrationStore.setState({ integration: null });
    getIntegration.mockRejectedValueOnce(new Error("down"));
    renderAt(<Setting />);
    await userEvent.click(await screen.findByRole("button", { name: /Try again/ }));
    expect(getIntegration).toHaveBeenCalledTimes(2);
  });

  it("says so without WhatsApp access", () => {
    perms.list = [];
    renderAt(<Setting />);
    expect(screen.getByText("No access")).toBeInTheDocument();
  });
});

describe("Templates", () => {
  const fetchTemplates = vi.fn();
  const rejected = {
    id: "t3",
    name: "otp_login",
    category: "AUTHENTICATION",
    status: "REJECTED",
    language: "en_IN",
    createdAt: "2026-12-08T10:00:00.000Z",
    lastUsedAt: null,
    isFavourite: false,
    rejectedReason: "INVALID_FORMAT",
    components: [{ type: "BODY", text: "{{1}} is your verification code." }],
  };

  beforeEach(() => {
    fetchTemplates.mockReset().mockResolvedValue(undefined);
    useTemplateListStore.setState({
      templates: [rejected],
      counts: { all: 3, draft: 0, pending: 1, approved: 1, actionRequired: 1 },
      loading: false,
      filters: { search: "", page: 1, limit: 20 },
      pagination: { totalDocs: 1, totalPages: 1 } as never,
      fetchTemplates,
    });
  });

  it("shows counts on the tabs and filters 'Action required' to everything WhatsApp stopped", async () => {
    renderAt(<TemplatesPage />);
    expect(screen.getByRole("tab", { name: /All\s*3/ })).toHaveAttribute("aria-selected", "true");
    await userEvent.click(screen.getByRole("tab", { name: /Action required/ }));
    expect(useTemplateListStore.getState().filters.status).toBe("REJECTED,PAUSED,DISABLED");
    expect(screen.getByText("Showing 1 template")).toBeInTheDocument();
  });

  it("previews a template with WhatsApp's rejection reason", async () => {
    renderAt(<TemplatesPage />);
    expect(screen.getByText("English (IN)")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Preview otp_login" }));
    const sheet = await screen.findByRole("dialog");
    expect(within(sheet).getByText("Rejection reason")).toBeInTheDocument();
    expect(within(sheet).getByText(/format isn't valid/)).toBeInTheDocument();
    expect(within(sheet).getByText("{{1}} is your verification code.")).toBeInTheDocument();
  });

  it("names languages and types in words", () => {
    expect(languageLabel("en_IN")).toBe("English (IN)");
    expect(languageLabel("hi")).toBe("Hindi");
    expect(languageLabel("zz_weird_code")).toBe("zz_weird_code");
    expect(templateTypeLabel([{ type: "HEADER", format: "IMAGE" }, { type: "BODY" }])).toBe("Image");
    expect(templateTypeLabel([{ type: "BODY" }])).toBe("Text");
  });
});

describe("Saved replies", () => {
  const reply = {
    id: "r1",
    name: "Price list",
    shortcut: "price_list",
    type: "document",
    text: "Here's our latest price list.",
    status: "PUBLISHED",
    favourite: true,
    createdByName: "Aisha Shah",
    createdAt: "2026-12-10T10:00:00.000Z",
    media: { url: "https://cdn.example.com/price.pdf", fileName: "Price list.pdf", size: 248000 },
  };

  beforeEach(() => {
    useCannedMessageStore.setState({ messages: [reply] as never, loading: false, error: null, fetchMessages: vi.fn().mockResolvedValue(undefined) });
  });

  it("asks in the row before deleting", async () => {
    const remove = vi.spyOn(whatsappCannedMessageService, "remove").mockResolvedValue({} as never);
    renderAt(<MessageTable />);
    expect(await screen.findByText("Showing 1 saved reply")).toBeInTheDocument();
    expect(screen.getByText("Published")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Delete Price list" }));
    const ask = screen.getByRole("alertdialog");
    expect(ask).toHaveTextContent("Delete “Price list”?");
    expect(screen.queryByRole("button", { name: "Delete Price list" })).not.toBeInTheDocument();
    await userEvent.click(within(ask).getByRole("button", { name: "Delete" }));
    expect(remove).toHaveBeenCalledWith("acc1", "r1");
  });

  it("shows the empty state with a New reply button", async () => {
    useCannedMessageStore.setState({ messages: [] });
    renderAt(<MessageTable />);
    expect(await screen.findByText("No saved replies yet")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /New reply/ })).toHaveLength(2);
  });
});
