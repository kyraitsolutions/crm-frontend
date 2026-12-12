import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { PERMISSIONS } from "@/rbac";
import { cleanKeywords } from "../../pages/OptinPage";
import WhatsAppOverviewPage from "../WhatsAppOverviewPage";
import type { TWhatsAppOverview } from "../whatsapp-overview.api";
import { activeWhatsAppLink, whatsappGroupsFor, WHATSAPP_SETTINGS_BASE } from "../whatsapp-settings-nav";

const fetchOverview = vi.fn();
const resubscribeWebhook = vi.fn();
vi.mock("../whatsapp-overview.api", () => ({
  whatsappOverviewApi: { fetchOverview: (...args: unknown[]) => fetchOverview(...args), resubscribeWebhook: (...args: unknown[]) => resubscribeWebhook(...args) },
}));
vi.mock("@/stores", () => ({ useAuthStore: (pick: (s: { accountId: string }) => unknown) => pick({ accountId: "acc1" }) }));
vi.mock("@/stores/account-access.store", () => ({ useAccountAccessStore: (pick: (s: { permissions: string[] }) => unknown) => pick({ permissions: ["whatsapp.view", "whatsapp.edit"] }) }));
const { toastSuccess } = vi.hoisted(() => ({ toastSuccess: vi.fn() }));
vi.mock("@/services", async (orig) => ({ ...(await orig<object>()), ToastMessageService: class { success = toastSuccess; error = vi.fn(); apiError = vi.fn(); } }));
vi.mock("@/hooks/useSubscription", () => ({ useSubscription: () => ({ canAccessFeature: () => true, isTrial: false, usage: {}, limits: {}, isExpired: false }) }));
vi.mock("@/components/subscription/FeatureGate", () => ({ FeatureGate: ({ children }: { children: React.ReactNode }) => <>{children}</> }));
// recharts needs a real layout box; the chart itself isn't under test.
vi.mock("recharts", async (orig) => {
  const mod = await orig<typeof import("recharts")>();
  return { ...mod, ResponsiveContainer: ({ children }: { children: React.ReactNode }) => <div style={{ width: 600, height: 200 }}>{children}</div> };
});

const counts = (over: Partial<TWhatsAppOverview["messages"]["current"]> = {}) => ({
  sent: 120,
  delivered: 110,
  read: 80,
  failed: 4,
  received: 60,
  deliveredRate: 91.7,
  readRate: 66.7,
  failedRate: 3.3,
  ...over,
});

const overview = (over: Partial<TWhatsAppOverview> = {}): TWhatsAppOverview => ({
  checkedAt: "2026-12-10T10:00:00.000Z",
  period: { days: 30, from: "2026-11-10", to: "2026-12-10", timezone: "Asia/Kolkata" },
  account: {
    integrationId: "int1",
    connectedAt: "2026-01-05T00:00:00.000Z",
    isConnected: true,
    webhookSubscribed: true,
    lastInboundAt: "2026-12-10T08:00:00.000Z",
    live: { checkedAt: "2026-12-10T10:00:00.000Z", ok: true, error: null },
    onboardingCompleted: true,
    lastProfileSyncAt: null,
    phone: {
      id: "p1",
      display: "+91 98765 43210",
      verifiedName: "Kyra Store",
      qualityRating: "YELLOW",
      messagingLimitTier: "TIER_1K",
      accountMode: "LIVE",
      nameStatus: "APPROVED",
      codeVerificationStatus: "VERIFIED",
      newNameStatus: null,
      platformType: "CLOUD_API",
      status: "CONNECTED",
      throughputLevel: "STANDARD",
      isOfficialBusinessAccount: false,
      isOnBizApp: false,
    },
    business: { id: "b1", name: "Kyra Pvt Ltd" },
    waba: { id: "w1", name: "Kyra WABA", timezone: "71", marketingMessagesStatus: null },
    profile: { about: "We sell plants", description: "", email: "", address: "", websites: [], vertical: "", profilePictureUrl: "" },
  },
  messages: { current: counts(), previous: counts({ sent: 100, deliveredRate: 90 }), trend: [{ date: "2026-12-09", sent: 5, received: 2 }] },
  chats: { started: 14, replyWindowOpen: 3 },
  templates: { total: 4, approved: 2, pending: 1, rejected: 1, paused: 0, draft: 0 },
  cannedReplies: 0,
  campaigns: [],
  ...over,
});

const renderPage = () =>
  render(
    <MemoryRouter>
      <WhatsAppOverviewPage />
    </MemoryRouter>,
  );

describe("WhatsApp settings menu", () => {
  it("marks the right entry for nested pages and ignores trailing slashes", () => {
    expect(activeWhatsAppLink(`${WHATSAPP_SETTINGS_BASE}/overview/`)?.id).toBe("overview");
    expect(activeWhatsAppLink(`${WHATSAPP_SETTINGS_BASE}/template-messages/create`)?.id).toBe("templates");
    expect(activeWhatsAppLink(`${WHATSAPP_SETTINGS_BASE}/canned-messages/create`)?.id).toBe("canned");
    expect(activeWhatsAppLink(`${WHATSAPP_SETTINGS_BASE}/unknown`)).toBeNull();
  });

  it("hides Live chat rules without live chat access and drops empty groups", () => {
    const ids = (perms: string[]) => whatsappGroupsFor(perms).flatMap((g) => g.links.map((l) => l.id));
    expect(ids([PERMISSIONS.WHATSAPP.VIEW])).toContain("live-chat");
    expect(ids([])).not.toContain("live-chat");
    expect(ids([])).not.toContain("ai-agent"); // the AI agent is in Settings › AI Agent, not here
    expect(whatsappGroupsFor([]).map((g) => g.id)).not.toContain("inbox");
  });
});

describe("WhatsApp overview page", () => {
  beforeEach(() => {
    fetchOverview.mockReset();
  });

  it("shows health, figures with changes, and set-up warnings", async () => {
    fetchOverview.mockResolvedValue(overview());
    renderPage();
    expect(await screen.findByRole("heading", { name: "Account health" })).toBeInTheDocument();
    expect(fetchOverview).toHaveBeenCalledWith("acc1", 30, false);

    expect(screen.getAllByText("Medium").length).toBeGreaterThan(0);
    expect(screen.getAllByText("1,000 customers / day").length).toBeGreaterThan(0);
    const figures = screen.getByRole("region", { name: "Message figures" });
    expect(within(figures).getByText("120")).toBeInTheDocument();
    expect(within(figures).getByText("20%")).toBeInTheDocument(); // sent 100 → 120
    expect(within(figures).getByText("1.7 pts")).toBeInTheDocument(); // delivered 90 → 91.7
    expect(screen.getByText("1 rejected: fix and resubmit")).toBeInTheDocument();
    expect(screen.getByText(/No campaigns yet/)).toBeInTheDocument();

    // Details from the old screen
    expect(screen.getByRole("heading", { name: "Connection status" })).toBeInTheDocument();
    expect(screen.getAllByText("Live").length).toBeGreaterThan(0); // account mode
    expect(screen.getByText("p1")).toBeInTheDocument(); // phone number ID
    expect(screen.getByText("Registered (Cloud API)")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Copy WhatsApp Business Account ID" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Set up AI agent/ })).toHaveAttribute("href", "/dashboard/settings/ai-agent");
    expect(screen.queryByText(/Fix now/)).not.toBeInTheDocument();
  });

  it("fixes 'not receiving' in one click, then checks again with WhatsApp", async () => {
    const off = overview();
    off.account.webhookSubscribed = false;
    fetchOverview.mockResolvedValueOnce(off).mockResolvedValue(overview());
    resubscribeWebhook.mockResolvedValue({ webhookSubscribed: true });
    const user = userEvent.setup();
    renderPage();
    const fix = await screen.findAllByRole("button", { name: "Fix now" });
    expect(screen.getAllByText("Not receiving").length).toBeGreaterThan(0);
    await user.click(fix[0]);
    expect(resubscribeWebhook).toHaveBeenCalledWith("acc1");
    expect(toastSuccess).toHaveBeenCalled();
    expect(fetchOverview).toHaveBeenLastCalledWith("acc1", 30, true);
    expect(await screen.findAllByText("Receiving")).not.toHaveLength(0);
  });

  it("doesn't raise a false alarm when WhatsApp couldn't be asked", async () => {
    const unknown = overview();
    unknown.account.webhookSubscribed = false;
    unknown.account.live = { checkedAt: null, ok: false, error: "Couldn't reach WhatsApp. Showing the last saved details." };
    fetchOverview.mockResolvedValue(unknown);
    renderPage();
    expect(await screen.findByText(/Couldn't reach WhatsApp/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Fix now" })).not.toBeInTheDocument();
    expect(screen.getAllByText("Couldn't check").length).toBeGreaterThan(0);
  });

  it("checks with WhatsApp on demand", async () => {
    fetchOverview.mockResolvedValue(overview());
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole("button", { name: /Check now/ }));
    expect(fetchOverview).toHaveBeenLastCalledWith("acc1", 30, true);
  });

  it("reloads for a new period", async () => {
    fetchOverview.mockResolvedValue(overview());
    const user = userEvent.setup();
    renderPage();
    await screen.findByRole("heading", { name: "Account health" });
    await user.click(screen.getByRole("radio", { name: "7 days" }));
    expect(fetchOverview).toHaveBeenLastCalledWith("acc1", 7, false);
    expect(screen.getByRole("radio", { name: "7 days" })).toHaveAttribute("aria-checked", "true");
  });

  it("says so when there are no messages yet", async () => {
    fetchOverview.mockResolvedValue(overview({ messages: { current: counts({ sent: 0, received: 0 }), previous: counts(), trend: [{ date: "2026-12-09", sent: 0, received: 0 }] } }));
    renderPage();
    expect(await screen.findByText("No WhatsApp messages in this period yet.")).toBeInTheDocument();
  });

  it("offers to connect when WhatsApp isn't connected", async () => {
    fetchOverview.mockRejectedValue({ status: 424, message: "WhatsApp isn't connected to this account." });
    renderPage();
    expect(await screen.findByRole("alert")).toHaveTextContent("WhatsApp isn't connected");
    expect(screen.getByRole("link", { name: "Connect WhatsApp" })).toHaveAttribute("href", WHATSAPP_SETTINGS_BASE);
  });

  it("offers a retry on other errors", async () => {
    fetchOverview.mockRejectedValueOnce({ status: 500, message: "Server error" }).mockResolvedValueOnce(overview());
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("heading", { name: "Account health" })).toBeInTheDocument();
  });
});

describe("opt-in keywords", () => {
  it("trims, drops empties and case-insensitive repeats", () => {
    expect(cleanKeywords([" Stop ", "", "stop", "UNSUBSCRIBE", "  "])).toEqual(["Stop", "UNSUBSCRIBE"]);
  });
});
