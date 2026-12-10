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
vi.mock("../whatsapp-overview.api", () => ({ whatsappOverviewApi: { fetchOverview: (...args: unknown[]) => fetchOverview(...args) } }));
vi.mock("@/stores", () => ({ useAuthStore: (pick: (s: { accountId: string }) => unknown) => pick({ accountId: "acc1" }) }));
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
    webhookSubscribed: true,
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
      isOfficialBusinessAccount: false,
      isOnBizApp: false,
    },
    business: { id: "b1", name: "Kyra Pvt Ltd" },
    waba: { id: "w1", name: "Kyra WABA", timezone: null },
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
    expect(fetchOverview).toHaveBeenCalledWith("acc1", 30);

    expect(screen.getByText("Medium")).toBeInTheDocument();
    expect(screen.getByText("1,000 customers / day")).toBeInTheDocument();
    const figures = screen.getByRole("region", { name: "Message figures" });
    expect(within(figures).getByText("120")).toBeInTheDocument();
    expect(within(figures).getByText("20%")).toBeInTheDocument(); // sent 100 → 120
    expect(within(figures).getByText("1.7 pts")).toBeInTheDocument(); // delivered 90 → 91.7
    expect(screen.getByText("1 rejected: fix and resubmit")).toBeInTheDocument();
    expect(screen.getByText(/No campaigns yet/)).toBeInTheDocument();
  });

  it("reloads for a new period", async () => {
    fetchOverview.mockResolvedValue(overview());
    const user = userEvent.setup();
    renderPage();
    await screen.findByRole("heading", { name: "Account health" });
    await user.click(screen.getByRole("radio", { name: "7 days" }));
    expect(fetchOverview).toHaveBeenLastCalledWith("acc1", 7);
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
