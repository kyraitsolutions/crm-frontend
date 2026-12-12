import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import FlowNameDialog from "@/components/chatFlowEditior/FlowNameDialog";
import { useAccountAccessStore } from "@/stores/account-access.store";

import ChatFlows, { usageText } from "../ChatFlows";
import { chatflowService } from "../services/chatflow.service";
import type { TChatFlowSummary } from "../types/chatflow.type";

// Automation › Chatflows list: status tabs, usage, make live / archive / copy / delete, permissions.

const { snack } = vi.hoisted(() => ({ snack: vi.fn() }));
vi.mock("notistack", () => ({ enqueueSnackbar: snack }));
vi.mock("@/components/subscription/FeatureGate", () => ({ FeatureGate: ({ children }: { children: React.ReactNode }) => <>{children}</> }));
vi.mock("@/stores", async (orig) => ({
  ...(await orig<object>()),
  useAuthStore: (pick: (s: unknown) => unknown) => pick({ user: { email: "o@x.com" }, accountId: "w1" }),
}));

const flow = (over: Partial<TChatFlowSummary>): TChatFlowSummary => ({
  id: "f1",
  name: "Lead capture",
  description: "",
  status: "published",
  steps: 5,
  version: 4,
  createdAt: "2026-11-02T10:00:00.000Z",
  updatedAt: "2026-12-11T09:30:00.000Z",
  usage: { chatbots: [], whatsapp: false },
  ...over,
});
const LIVE = flow({ usage: { chatbots: [{ id: "b1", name: "Website help" }], whatsapp: true } });
const DRAFT = flow({ id: "f2", name: "Order status", status: "draft", steps: 3, version: 1 });
const COUNTS = { all: 2, draft: 1, published: 1, archived: 0 };

const mount = () => {
  const list = vi.spyOn(chatflowService, "list").mockResolvedValue({ data: { docs: [LIVE, DRAFT], counts: COUNTS } });
  render(
    <MemoryRouter>
      <ChatFlows />
    </MemoryRouter>,
  );
  return list;
};

beforeEach(() => {
  snack.mockClear();
  useAccountAccessStore.setState({ permissions: ["*"] } as never);
});
afterEach(() => vi.restoreAllMocks());

describe("usageText", () => {
  it("names who uses a flow in plain words", () => {
    expect(usageText(flow({}))).toBe("");
    expect(usageText(LIVE)).toBe("Website help and WhatsApp auto-reply");
    expect(usageText(flow({ usage: { chatbots: [{ id: "1", name: "A" }, { id: "2", name: "B" }, { id: "3", name: "C" }], whatsapp: true } }))).toBe("A, B and 2 more");
  });
});

describe("Chatflows list", () => {
  it("shows each flow with status, steps and who uses it", async () => {
    const list = mount();
    const card = (await screen.findByRole("link", { name: "Lead capture" })).closest("li")!;
    expect(within(card).getByText("Live")).toBeInTheDocument();
    expect(within(card).getByText("Website help and WhatsApp auto-reply")).toBeInTheDocument();
    expect(screen.getByText("Not attached to a chatbot or WhatsApp yet")).toBeInTheDocument();
    expect(list).toHaveBeenCalledWith("w1", expect.objectContaining({ status: undefined }));
    expect(screen.getByRole("tab", { name: /drafts\s*1/i })).toBeInTheDocument();
  });

  it("filters by status tab", async () => {
    const list = mount();
    await screen.findByRole("link", { name: "Lead capture" });
    await userEvent.click(screen.getByRole("tab", { name: /drafts/i }));
    await waitFor(() => expect(list).toHaveBeenLastCalledWith("w1", expect.objectContaining({ status: "draft" })));
  });

  it("makes a draft live and copies a flow", async () => {
    mount();
    await screen.findByRole("link", { name: "Order status" });
    const status = vi.spyOn(chatflowService, "setStatus").mockResolvedValue({ status: 200, message: "ok", data: { doc: DRAFT } } as never);
    const copy = vi.spyOn(chatflowService, "duplicate").mockResolvedValue({ status: 201, message: "ok", data: { doc: { id: "f9", name: "Order status (copy)" } } });

    await userEvent.click(screen.getByRole("button", { name: "Actions for Order status" }));
    await userEvent.click(await screen.findByRole("menuitem", { name: /make live/i }));
    await waitFor(() => expect(status).toHaveBeenCalledWith("w1", "f2", "published"));

    await userEvent.click(screen.getByRole("button", { name: "Actions for Lead capture" }));
    expect(screen.queryByRole("menuitem", { name: /make live/i })).toBeNull();
    await userEvent.click(await screen.findByRole("menuitem", { name: /make a copy/i }));
    await waitFor(() => expect(copy).toHaveBeenCalledWith("w1", "f1"));
  });

  it("warns who stops using a flow before deleting it", async () => {
    mount();
    await screen.findByRole("link", { name: "Lead capture" });
    const del = vi.spyOn(chatflowService, "deleteChatFlow").mockResolvedValue({ status: 200, message: "ok", data: { doc: { id: "f1", name: "Lead capture", detached: LIVE.usage } } });
    await userEvent.click(screen.getByRole("button", { name: "Actions for Lead capture" }));
    await userEvent.click(await screen.findByRole("menuitem", { name: /delete/i }));
    const dialog = await screen.findByRole("dialog");
    expect(dialog.textContent).toContain("Website help and WhatsApp auto-reply will stop using it");
    await userEvent.click(within(dialog).getByRole("button", { name: /delete flow/i }));
    await waitFor(() => expect(del).toHaveBeenCalledWith("w1", "f1"));
  });

  it("view-only users see no create or change actions", async () => {
    useAccountAccessStore.setState({ permissions: ["chatbots.view"] } as never);
    mount();
    await screen.findByRole("link", { name: "Lead capture" });
    expect(screen.queryByRole("link", { name: /new flow/i })).toBeNull();
    expect(screen.getAllByRole("link", { name: /view flow/i }).length).toBe(2);
    await userEvent.click(screen.getByRole("button", { name: "Actions for Order status" }));
    expect(screen.queryByRole("menuitem", { name: /make live|archive|delete|copy/i })).toBeNull();
  });
});

describe("FlowNameDialog", () => {
  it("asks for a name before saving", async () => {
    const onSave = vi.fn();
    render(<FlowNameDialog open initialName="" onClose={() => {}} onSave={onSave} />);
    await userEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(screen.getByText("Give the flow a name")).toBeInTheDocument();
    expect(onSave).not.toHaveBeenCalled();
    await userEvent.type(screen.getByLabelText(/flow name/i), "  Welcome ");
    await userEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(onSave).toHaveBeenCalledWith("Welcome");
  });
});
