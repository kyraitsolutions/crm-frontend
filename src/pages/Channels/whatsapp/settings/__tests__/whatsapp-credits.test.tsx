import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import WhatsAppCreditsPage from "../WhatsAppCreditsPage";
import type { TWhatsAppCredits } from "../whatsapp-credits.api";
import { activeWhatsAppLink, WHATSAPP_SETTINGS_BASE } from "../whatsapp-settings-nav";

const { api, perms, toastSuccess } = vi.hoisted(() => ({
  api: { fetchCredits: vi.fn(), addEntry: vi.fn(), removeEntry: vi.fn() },
  perms: { list: ["whatsapp.view", "whatsapp.edit"] as string[] },
  toastSuccess: vi.fn(),
}));

vi.mock("../whatsapp-credits.api", () => ({ whatsappCreditsApi: api }));
vi.mock("@/stores", () => ({ useAuthStore: (pick: (s: { accountId: string }) => unknown) => pick({ accountId: "acc1" }) }));
vi.mock("@/stores/account-access.store", () => ({ useAccountAccessStore: (pick: (s: { permissions: string[] }) => unknown) => pick({ permissions: perms.list }) }));
vi.mock("@/services", async (orig) => ({ ...(await orig<object>()), ToastMessageService: class { success = toastSuccess; error = vi.fn(); } }));
// recharts needs a real layout box; the chart itself isn't under test.
vi.mock("recharts", async (orig) => {
  const mod = await orig<typeof import("recharts")>();
  return { ...mod, ResponsiveContainer: ({ children }: { children: React.ReactNode }) => <div style={{ width: 600, height: 200 }}>{children}</div> };
});

const totals = (cost: number, charged: number) => ({ cost, chargedMessages: charged, freeMessages: 40, avgCostPerMessage: charged ? cost / charged : null });

const credits = (over: Partial<TWhatsAppCredits> = {}): TWhatsAppCredits => ({
  checkedAt: "2026-12-20T10:00:00.000Z",
  currency: "INR",
  period: { days: 30, from: "2026-11-20T10:00:00.000Z", to: "2026-12-20T10:00:00.000Z", timezone: "Asia/Kolkata" },
  meta: { ok: true, error: null, fetchedAt: "2026-12-20T10:00:00.000Z", cached: false, costAvailable: true },
  balance: {
    left: 1840.5,
    opening: 0,
    added: 3000,
    spent: 1159.5,
    countedFrom: "2026-11-25T00:00:00.000Z",
    anchor: "first_topup",
    partial: false,
    dailyAverage: 85,
    daysLeft: 21,
    status: "ok",
    lastTopUp: { amount: 3000, at: "2026-11-25T00:00:00.000Z" },
    remainingShare: 61.4,
  },
  spend: {
    current: totals(1159.5, 1300),
    previous: totals(900, 1000),
    costChange: 28.8,
    byCategory: [
      { key: "MARKETING", label: "Marketing", cost: 1014, chargedMessages: 1200, freeMessages: 0, share: 87.5, avgCost: 0.845 },
      { key: "UTILITY", label: "Utility", cost: 145.5, chargedMessages: 100, freeMessages: 0, share: 12.5, avgCost: 1.455 },
      { key: "SERVICE", label: "Service", cost: 0, chargedMessages: 0, freeMessages: 40, share: 0, avgCost: null },
    ],
    byCountry: [{ country: "IN", cost: 1159.5, messages: 1340 }],
    daily: [
      { date: "2026-12-19", cost: 100, messages: 120, byCategory: { MARKETING: 90, UTILITY: 10 } },
      { date: "2026-12-20", cost: 50, messages: 60, byCategory: { MARKETING: 50 } },
    ],
  },
  entries: [{ id: "e1", kind: "topup", amount: 3000, currency: "INR", at: "2026-11-25T00:00:00.000Z", note: "UPI", createdByName: "Asha", createdAt: "2026-11-25T00:00:00.000Z" }],
  entriesInOtherCurrency: 0,
  billingHubUrl: "https://business.facebook.com/billing_hub/accounts",
  ...over,
});

const renderPage = () =>
  render(
    <MemoryRouter>
      <WhatsAppCreditsPage />
    </MemoryRouter>,
  );

beforeEach(() => {
  vi.clearAllMocks();
  perms.list = ["whatsapp.view", "whatsapp.edit"];
});

describe("WhatsApp credits & spend", () => {
  it("is in the WhatsApp menu", () => {
    expect(activeWhatsAppLink(`${WHATSAPP_SETTINGS_BASE}/credits`)?.id).toBe("credits");
  });

  it("shows balance left, days to go, spend, categories and entries", async () => {
    api.fetchCredits.mockResolvedValue(credits());
    renderPage();
    const balance = await screen.findByRole("region", { name: "Balance left" });
    expect(within(balance).getByText("₹1,840.50")).toBeInTheDocument();
    expect(within(balance).getByText(/About 21 days left at ₹85.00 a day/)).toBeInTheDocument();
    expect(within(balance).getByText("Healthy")).toBeInTheDocument();
    expect(within(balance).getByRole("progressbar")).toHaveAttribute("aria-valuenow", "61.4");
    expect(screen.getByText("28.8%")).toBeInTheDocument();
    const types = screen.getByRole("region", { name: "By message type" });
    expect(within(types).getByText("Marketing")).toBeInTheDocument();
    expect(within(types).getByText("87.5%")).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "UPI" })).toBeInTheDocument();
    expect(api.fetchCredits).toHaveBeenCalledWith("acc1", 30, false);
  });

  it("warns when the balance is low or used up", async () => {
    api.fetchCredits.mockResolvedValue(credits({ balance: { ...credits().balance!, left: 120, daysLeft: 2, status: "low" } }));
    const { unmount } = renderPage();
    expect(await screen.findByText(/runs out in about 2 days/)).toBeInTheDocument();
    unmount();

    api.fetchCredits.mockResolvedValue(credits({ balance: { ...credits().balance!, left: -5, daysLeft: 0, status: "empty" } }));
    renderPage();
    expect(await screen.findByRole("alert")).toHaveTextContent(/looks used up/);
  });

  it("explains how to start when nothing is recorded yet", async () => {
    api.fetchCredits.mockResolvedValue(credits({ balance: null, entries: [] }));
    renderPage();
    expect(await screen.findByText(/Meta doesn't share your WhatsApp balance/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /Enter balance/ }));
    expect(await screen.findByRole("dialog", { name: "Update balance from Billing Hub" })).toBeInTheDocument();
  });

  it("keeps the entries when Meta can't be asked", async () => {
    api.fetchCredits.mockResolvedValue(
      credits({ meta: { ok: false, error: "WhatsApp access has expired. Reconnect WhatsApp from Integrations.", fetchedAt: null, cached: false, costAvailable: true }, spend: null, balance: { ...credits().balance!, left: null, spent: null, daysLeft: null, status: "unknown" } }),
    );
    renderPage();
    expect(await screen.findByText(/Couldn't get spend from Meta: WhatsApp access has expired/)).toBeInTheDocument();
    expect(screen.getByText("Can't check now")).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "UPI" })).toBeInTheDocument();
  });

  it("adds a top-up in the billing currency, then reloads", async () => {
    api.fetchCredits.mockResolvedValue(credits());
    api.addEntry.mockResolvedValue({});
    renderPage();
    await userEvent.click(await screen.findByRole("button", { name: /Add top-up/ }));
    const dialog = await screen.findByRole("dialog", { name: "Add a top-up" });

    await userEvent.click(within(dialog).getByRole("button", { name: "Add top-up" }));
    expect(within(dialog).getByRole("alert")).toHaveTextContent(/more than 0/);

    await userEvent.type(within(dialog).getByLabelText(/Amount added/), "2,500");
    await userEvent.type(within(dialog).getByLabelText(/Note/), "UPI ref 88");
    await userEvent.click(within(dialog).getByRole("button", { name: "Add top-up" }));
    await waitFor(() => expect(api.addEntry).toHaveBeenCalledWith("acc1", expect.objectContaining({ kind: "topup", amount: 2500, currency: "INR", note: "UPI ref 88" })));
    expect(toastSuccess).toHaveBeenCalledWith("Top-up added");
    expect(api.fetchCredits).toHaveBeenCalledTimes(2);
  });

  it("asks before deleting an entry", async () => {
    api.fetchCredits.mockResolvedValue(credits());
    api.removeEntry.mockResolvedValue(undefined);
    renderPage();
    await userEvent.click(await screen.findByRole("button", { name: /Delete top-up of ₹3,000/ }));
    const dialog = await screen.findByRole("dialog", { name: "Delete this entry?" });
    await userEvent.click(within(dialog).getByRole("button", { name: /Delete/ }));
    await waitFor(() => expect(api.removeEntry).toHaveBeenCalledWith("acc1", "e1"));
  });

  it("is read-only without edit access", async () => {
    perms.list = ["whatsapp.view"];
    api.fetchCredits.mockResolvedValue(credits());
    renderPage();
    await screen.findByRole("region", { name: "Balance left" });
    expect(screen.queryByRole("button", { name: /Add top-up/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Delete top-up/ })).not.toBeInTheDocument();
  });

  it("reloads for another period", async () => {
    api.fetchCredits.mockResolvedValue(credits());
    renderPage();
    await screen.findByRole("region", { name: "Balance left" });
    await userEvent.click(screen.getByRole("radio", { name: "7 days" }));
    await waitFor(() => expect(api.fetchCredits).toHaveBeenLastCalledWith("acc1", 7, false));
  });
});
