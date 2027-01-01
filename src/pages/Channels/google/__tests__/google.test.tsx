import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { GOOGLE_PATHS } from "@/constants/routes/google.path";

import type { TGoogleLeadForms, TGoogleStatus } from "../google.api";
import { activeGoogleLink, GOOGLE_GROUPS } from "../google-nav";
import GoogleConnectionPage from "../GoogleConnectionPage";
import GoogleLeadFormsPage from "../GoogleLeadFormsPage";

const { perms, api, toastError, toastSuccess } = vi.hoisted(() => ({
  perms: { list: ["google.view", "google.edit"] as string[] },
  api: {
    status: vi.fn(),
    connect: vi.fn(),
    disconnect: vi.fn(),
    leadForms: vi.fn(),
    leadFormsKey: vi.fn(),
    rotateLeadFormsKey: vi.fn(),
    disableLeadForms: vi.fn(),
  },
  toastError: vi.fn(),
  toastSuccess: vi.fn(),
}));

vi.mock("@/stores", () => ({ useAuthStore: (pick: (s: { accountId: string }) => unknown) => pick({ accountId: "acc1" }) }));
vi.mock("@/stores/account-access.store", () => ({ useAccountAccessStore: (pick: (s: { permissions: string[] }) => unknown) => pick({ permissions: perms.list }) }));
vi.mock("../google.api", () => ({ googleApi: api }));
vi.mock("@/services", async (orig) => ({ ...(await orig<object>()), ToastMessageService: class { success = toastSuccess; error = toastError; } }));

const PRODUCTS = (granted: string[] = []): TGoogleStatus["products"] =>
  (
    [
      ["ads", "Google Ads"],
      ["analytics", "Google Analytics"],
      ["searchConsole", "Search Console"],
      ["businessProfile", "Business Profile"],
      ["tagManager", "Tag Manager"],
    ] as const
  ).map(([key, label]) => ({ key, label, granted: granted.includes(key) }));

const STATUS_OFF: TGoogleStatus = { configured: true, connected: false, account: null, connectedAt: null, products: PRODUCTS() };
const STATUS_ON: TGoogleStatus = {
  configured: true,
  connected: true,
  account: { email: "owner@hotel.in", name: "Hotel Owner", picture: "" },
  connectedAt: "2027-01-01T10:00:00Z",
  products: PRODUCTS(["ads"]),
};
const FORMS_OFF: TGoogleLeadForms = { enabled: false, webhookUrl: "https://api.example.com/api/public/google/ads-leads/acc1", key: null, createdAt: null, lastLeadAt: null, leadCount: 0, lastTest: null };
const FORMS_ON: TGoogleLeadForms = { ...FORMS_OFF, enabled: true, createdAt: "2027-01-01T10:00:00Z" };

const renderPage = (page: JSX.Element) => render(<MemoryRouter>{page}</MemoryRouter>);

beforeEach(() => {
  vi.clearAllMocks();
  perms.list = ["google.view", "google.edit"];
});

describe("Google menu", () => {
  it("lists Connection and Lead forms and finds the active one", () => {
    expect(GOOGLE_GROUPS.flatMap((g) => g.links).map((l) => l.id)).toEqual(["connection", "lead-forms"]);
    expect(activeGoogleLink(`${GOOGLE_PATHS.LEAD_FORMS}/`)?.id).toBe("lead-forms");
    expect(activeGoogleLink(GOOGLE_PATHS.ROOT)?.id).toBe("connection");
    expect(activeGoogleLink("/dashboard/settings/facebook")).toBeNull();
  });
});

describe("Google › Connection", () => {
  it("offers Connect and an Allow button per product when not connected", async () => {
    api.status.mockResolvedValue(STATUS_OFF);
    renderPage(<GoogleConnectionPage />);
    expect(await screen.findByText("Google isn't connected to this account")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /connect google/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Allow Business Profile" })).toBeInTheDocument();
  });

  it("asks Google only for the product pressed", async () => {
    api.status.mockResolvedValue(STATUS_ON);
    api.connect.mockResolvedValue({ url: "https://accounts.google.com/o/oauth2/v2/auth?x=1" });
    const open = vi.spyOn(window, "open").mockReturnValue({ closed: false } as Window);
    renderPage(<GoogleConnectionPage />);
    await userEvent.click(await screen.findByRole("button", { name: "Allow Search Console" }));
    expect(api.connect).toHaveBeenCalledWith("acc1", ["searchConsole"]);
    expect(open).toHaveBeenCalledWith("https://accounts.google.com/o/oauth2/v2/auth?x=1", "google-login", expect.any(String));
    open.mockRestore();
  });

  it("shows the account, allowed products and disconnects after confirming", async () => {
    api.status.mockResolvedValue(STATUS_ON);
    api.disconnect.mockResolvedValue(STATUS_OFF);
    renderPage(<GoogleConnectionPage />);
    expect(await screen.findByText("Hotel Owner")).toBeInTheDocument();
    expect(screen.getByText(/owner@hotel\.in/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Allow Google Ads" })).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: /^disconnect$/i }));
    const dialog = await screen.findByRole("dialog");
    await userEvent.click(within(dialog).getByRole("button", { name: /^disconnect$/i }));
    await waitFor(() => expect(api.disconnect).toHaveBeenCalledWith("acc1"));
    expect(await screen.findByText("Google isn't connected to this account")).toBeInTheDocument();
  });

  it("hides connect controls from view-only users", async () => {
    perms.list = ["google.view"];
    api.status.mockResolvedValue(STATUS_OFF);
    renderPage(<GoogleConnectionPage />);
    expect(await screen.findByText(/ask an admin/i)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /connect google/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^allow/i })).not.toBeInTheDocument();
  });

  it("warns when the server has no Google keys", async () => {
    api.status.mockResolvedValue({ ...STATUS_OFF, configured: false });
    renderPage(<GoogleConnectionPage />);
    expect(await screen.findByRole("alert")).toHaveTextContent(/isn't set up on this server/i);
    expect(screen.queryByRole("button", { name: /connect google/i })).not.toBeInTheDocument();
  });
});

describe("Google › Lead forms", () => {
  it("turns leads on and shows the new key", async () => {
    api.leadForms.mockResolvedValue(FORMS_OFF);
    api.rotateLeadFormsKey.mockResolvedValue({ ...FORMS_ON, key: "k".repeat(32) });
    renderPage(<GoogleLeadFormsPage />);
    await userEvent.click(await screen.findByRole("button", { name: /turn on google ads leads/i }));
    expect(api.rotateLeadFormsKey).toHaveBeenCalledWith("acc1");
    expect(await screen.findByText("k".repeat(32))).toBeInTheDocument();
    expect(screen.getByText(FORMS_OFF.webhookUrl)).toBeInTheDocument();
  });

  it("loads the key only when an editor asks to see it", async () => {
    api.leadForms.mockResolvedValue(FORMS_ON);
    api.leadFormsKey.mockResolvedValue({ key: "secret-key-123" });
    renderPage(<GoogleLeadFormsPage />);
    await screen.findByText("Webhook details");
    expect(api.leadFormsKey).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Show key" }));
    expect(await screen.findByText("secret-key-123")).toBeInTheDocument();
  });

  it("never shows the key to view-only users", async () => {
    perms.list = ["google.view"];
    api.leadForms.mockResolvedValue(FORMS_ON);
    renderPage(<GoogleLeadFormsPage />);
    expect(await screen.findByText("Only admins can see the key.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Show key" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /new key/i })).not.toBeInTheDocument();
  });

  it("shows the Google Ads test and lead count", async () => {
    api.leadForms.mockResolvedValue({ ...FORMS_ON, leadCount: 12, lastLeadAt: "2027-01-01T11:00:00Z", lastTest: { at: "2027-01-01T10:30:00Z", leadId: "t1", fields: ["Full Name", "User Phone"] } });
    renderPage(<GoogleLeadFormsPage />);
    const activity = (await screen.findByRole("heading", { name: "Activity" })).closest("section")!;
    expect(within(activity).getByText(/test received/i)).toBeInTheDocument();
    expect(screen.getByText("Full Name, User Phone")).toBeInTheDocument();
    expect(screen.getByText("12")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /open leads centre/i })).toHaveAttribute("href", expect.stringContaining("/acc1/leads"));
  });

  it("asks before making a new key", async () => {
    api.leadForms.mockResolvedValue(FORMS_ON);
    api.rotateLeadFormsKey.mockResolvedValue({ ...FORMS_ON, key: "new-key" });
    renderPage(<GoogleLeadFormsPage />);
    await userEvent.click(await screen.findByRole("button", { name: /new key/i }));
    expect(api.rotateLeadFormsKey).not.toHaveBeenCalled();
    const dialog = await screen.findByRole("dialog");
    expect(dialog).toHaveTextContent(/stops working at once/i);
    await userEvent.click(within(dialog).getByRole("button", { name: /make new key/i }));
    await waitFor(() => expect(api.rotateLeadFormsKey).toHaveBeenCalledTimes(1));
  });
});
