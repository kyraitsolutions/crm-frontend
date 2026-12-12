import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { KyraSlidingTabs } from "@/components/kyra";
import { WHATSAPP_MARKETING_PATHS } from "@/constants/routes/whatsapp-marketing.path";
import { whatsappTemplateService } from "@/pages/Channels/whatsapp/services/whatsapp-template.service";
import { useAccountAccessStore } from "@/stores/account-access.store";

import Overview from "../index";
import { whatsappBroadcastService as api } from "../services/whatsapp-broadcast.service";
import TemplatesPage from "../templates.page";
import type { TWhatsAppInsights } from "../types";
import { durationLabel, hourLabel } from "../ui/wa-report";

// WhatsApp marketing Overview (insights + PDF), Templates (status, results, "Use in a campaign"), sliding tabs.

const { snack, overviewPdf, saved } = vi.hoisted(() => ({ snack: vi.fn(), overviewPdf: vi.fn(), saved: vi.fn() }));
vi.mock("notistack", () => ({ enqueueSnackbar: snack }));
vi.mock("@/components/subscription/FeatureGate", () => ({ FeatureGate: ({ children }: { children: React.ReactNode }) => <>{children}</> }));
vi.mock("@/stores", async (orig) => ({
  ...(await orig<object>()),
  useAuthStore: (pick: (s: unknown) => unknown) => pick({ user: { email: "o@x.com" }, accountId: "w1", accountName: "Acme" }),
}));
vi.mock("@/stores/integration.store", () => ({ useIntegrationStore: (pick: (s: unknown) => unknown) => pick({ integration: null }) }));
vi.mock("../ui/wa-report", async (orig) => ({ ...(await orig<object>()), downloadOverviewReport: overviewPdf }));
// recharts needs a real layout; the numbers are what we check here.
vi.mock("recharts", async (orig) => {
  const real = await orig<Record<string, unknown>>();
  return { ...real, ResponsiveContainer: ({ children }: { children: React.ReactNode }) => <div style={{ width: 600, height: 240 }}>{children}</div> };
});

const ok = (data: unknown) => Promise.resolve({ status: 200, message: "ok", data } as never);
const kpi = (value: number, change: number | null) => ({ value, change });

const INSIGHTS: TWhatsAppInsights = {
  range: { key: "30d", days: 30, from: "2026-11-12T00:00:00.000Z", to: "2026-12-12T00:00:00.000Z", timeZone: "Asia/Kolkata" },
  totals: { queued: 1250, sent: 1200, delivered: 1100, read: 770, replied: 110, failed: 50, optedOut: 6, campaigns: 4 },
  rates: { deliveredRate: 91.7, readRate: 70, replyRate: 10, failRate: 4, optOutRate: 0.5 },
  kpis: { sent: kpi(1200, 20), deliveredRate: kpi(91.7, 1.2), readRate: kpi(70, -3), replyRate: kpi(10, 0.5), failRate: kpi(4, -1), optOutRate: kpi(0.5, null) },
  funnel: { sent: 1200, delivered: 1100, read: 770, replied: 110 },
  daily: [
    { day: "2026-12-10", sent: 600, delivered: 550, read: 400, replied: 60, failed: 20 },
    { day: "2026-12-11", sent: 600, delivered: 550, read: 370, replied: 50, failed: 30 },
  ],
  engagement: { readsByHour: Array.from({ length: 24 }, (_, h) => (h === 19 ? 90 : 10)), repliesByHour: Array(24).fill(2), readsByWeekday: [100, 120, 90, 80, 140, 130, 110], bestHour: 19, bestWeekday: 4 },
  timing: { avgReadMinutes: 42, avgReplyMinutes: 95, readWithinHourRate: 61.5 },
  failureReasons: [{ group: "not_on_whatsapp", label: "Not on WhatsApp", hint: "The number has no WhatsApp account.", count: 30, retryable: false }],
  topCampaigns: [{ id: "c1", name: "Diwali sale", status: "COMPLETED", templateName: "diwali_offer", sent: 800, delivered: 760, read: 600, replied: 90, failed: 10, deliveredRate: 95, readRate: 78.9, replyRate: 11.8 }],
  templates: [{ name: "diwali_offer", campaigns: 2, sent: 800, deliveredRate: 95, readRate: 78.9, replyRate: 11.8 }],
  active: [],
  cost: { rate: 0.78, currency: "INR", delivered: 1100, total: 858 },
  generatedAt: "2026-12-12T08:00:00.000Z",
};

const TEMPLATES = [
  { id: "t1", name: "diwali_offer", language: "en", category: "MARKETING", status: "APPROVED", isFavourite: true, createdAt: "2026-10-01T00:00:00.000Z", components: [{ type: "BODY", text: "Hi {{1}}, 20% off." }] },
  { id: "t2", name: "order_update", language: "en_US", category: "UTILITY", status: "APPROVED", isFavourite: false, createdAt: "2026-10-02T00:00:00.000Z", components: [{ type: "BODY", text: "Order {{1}} shipped." }] },
  { id: "t3", name: "winter_promo", language: "hi", category: "MARKETING", status: "REJECTED", isFavourite: false, createdAt: "2026-10-03T00:00:00.000Z", components: [{ type: "BODY", text: "Winter!" }] },
];
const COUNTS = { all: 3, draft: 0, pending: 0, approved: 2, actionRequired: 1 };
const PERF = [{ templateId: "t1", name: "diwali_offer", campaigns: 2, sent: 800, delivered: 760, read: 600, replied: 90, failed: 10, lastUsedAt: "2026-12-01T00:00:00.000Z", deliveredRate: 95, readRate: 78.9, replyRate: 11.8, failRate: 1.2, optOutRate: 0.3 }];

function Where() {
  const loc = useLocation();
  return <p data-testid="where">{loc.pathname + loc.search}</p>;
}

beforeEach(() => {
  snack.mockClear();
  overviewPdf.mockReset().mockResolvedValue(undefined);
  saved.mockReset();
  useAccountAccessStore.setState({ permissions: ["*"] } as never);
});
afterEach(() => vi.restoreAllMocks());

describe("report helpers", () => {
  it("labels hours and durations in plain words", () => {
    expect([hourLabel(0), hourLabel(9), hourLabel(12), hourLabel(19)]).toEqual(["12 am", "9 am", "12 pm", "7 pm"]);
    expect(durationLabel(null)).toBe("—");
    expect(durationLabel(42)).toMatch(/42 min/);
    expect(durationLabel(95)).toMatch(/1 h/);
  });
});

describe("Overview", () => {
  const mount = (url = "/o") => {
    vi.spyOn(api, "context").mockReturnValue(ok({ doc: { qualityRating: "GREEN", messagingLimit: 1000, usedInWindow: 250, remainingQuota: 750, displayPhoneNumber: "+91 98765 43210", verifiedName: "Acme", isConnected: true } }));
    vi.spyOn(api, "audienceOptions").mockReturnValue(ok({ doc: { withPhone: 5400, optedOut: 12, sources: [], tags: [] } }));
    const insights = vi.spyOn(api, "insights").mockReturnValue(ok({ doc: INSIGHTS }));
    render(
      <MemoryRouter initialEntries={[url]}>
        <Routes>
          <Route path="/o" element={<><Overview /><Where /></>} />
        </Routes>
      </MemoryRouter>,
    );
    return insights;
  };

  it("shows the period's numbers, timing, failures and top campaigns", async () => {
    const insights = mount();
    expect((await screen.findAllByText("1,200")).length).toBeGreaterThan(0);
    expect(screen.getByRole("region", { name: "Key numbers" }).textContent).toContain("91.7%");
    expect(insights).toHaveBeenCalledWith("w1", "30d", expect.any(String));
    expect(screen.getByText("Diwali sale")).toBeInTheDocument();
    expect(screen.getAllByText("Not on WhatsApp").length).toBeGreaterThan(0);
    expect(screen.getByText("High")).toBeInTheDocument(); // quality rating
  });

  it("switches the period and keeps it in the address", async () => {
    const insights = mount();
    await screen.findByText("Diwali sale");
    await userEvent.click(screen.getByRole("radio", { name: "7D" }));
    await waitFor(() => expect(insights).toHaveBeenLastCalledWith("w1", "7d", expect.any(String)));
    expect(screen.getByTestId("where").textContent).toContain("range=7d");
  });

  it("downloads a PDF of the period", async () => {
    mount("/o?range=90d");
    await screen.findByText("Diwali sale");
    await userEvent.click(screen.getByRole("button", { name: /download pdf/i }));
    await waitFor(() => expect(overviewPdf).toHaveBeenCalledWith(INSIGHTS, "Acme"));
  });
});

describe("Templates", () => {
  const mount = () => {
    const list = vi.spyOn(whatsappTemplateService, "getTemplates").mockImplementation(() => ok({ docs: TEMPLATES, pagination: { totalDocs: 3, totalPages: 1 }, counts: COUNTS }));
    vi.spyOn(api, "templatePerformance").mockReturnValue(ok({ docs: PERF }));
    render(
      <MemoryRouter initialEntries={["/t"]}>
        <Routes>
          <Route path="/t" element={<><TemplatesPage /><Where /></>} />
          <Route path="*" element={<Where />} />
        </Routes>
      </MemoryRouter>,
    );
    return list;
  };

  it("lists templates with status counts and campaign results", async () => {
    mount();
    const table = await screen.findByRole("table");
    const row = within(table).getByText("diwali_offer").closest("tr")!;
    expect(within(row).getByText("800")).toBeInTheDocument();
    expect(within(row).getByText("78.9%")).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /needs action\s*1/i })).toBeInTheDocument();
    expect(screen.getByText("Best read rate").parentElement?.parentElement?.textContent).toContain("78.9%");
  });

  it("offers 'Use' only on approved Marketing templates and opens the campaign with it", async () => {
    mount();
    const table = await screen.findByRole("table");
    const rowOf = (name: string) => within(table).getByText(name).closest("tr")!;
    expect(within(rowOf("order_update")).queryByRole("button", { name: /use/i })).toBeNull();
    expect(within(rowOf("winter_promo")).queryByRole("button", { name: /use/i })).toBeNull();
    await userEvent.click(within(rowOf("diwali_offer")).getByRole("button", { name: /^use$/i }));
    expect(screen.getByTestId("where").textContent).toBe(WHATSAPP_MARKETING_PATHS.campaignWithTemplate("w1", "t1"));
  });

  it("filters by status tab and shows results in the preview", async () => {
    const list = mount();
    await screen.findByRole("table");
    await userEvent.click(screen.getByRole("tab", { name: /needs action/i }));
    await waitFor(() => expect(list).toHaveBeenLastCalledWith("w1", expect.objectContaining({ status: "REJECTED,PAUSED,DISABLED", page: 1 })));
    await userEvent.click(screen.getAllByRole("button", { name: "Preview diwali_offer" })[0]);
    const sheet = await screen.findByRole("dialog");
    expect(within(sheet).getByText("Campaign results")).toBeInTheDocument();
    expect(within(sheet).getByRole("link", { name: /use in a campaign/i })).toHaveAttribute("href", expect.stringContaining("template=t1"));
  });

  it("hides campaign actions without the permission", async () => {
    useAccountAccessStore.setState({ permissions: ["whatsapp.view", "whatsappMarketing.view"] } as never);
    mount();
    await screen.findByRole("table");
    expect(screen.queryByRole("button", { name: /^use$/i })).toBeNull();
    expect(screen.queryByRole("button", { name: /create template/i })).toBeNull();
  });
});

describe("KyraSlidingTabs", () => {
  function Harness() {
    const [v, setV] = useState("a");
    return (
      <KyraSlidingTabs
        label="Pick"
        value={v}
        onChange={setV}
        items={[
          { value: "a", label: "Alpha", count: 2 },
          { value: "b", label: "Beta", count: 0 },
          { value: "c", label: "Gamma" },
        ]}
      />
    );
  }

  it("selects on click and with arrow keys, one tab stop", async () => {
    render(<Harness />);
    const alpha = screen.getByRole("tab", { name: /alpha/i });
    expect(alpha).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tab", { name: /beta/i })).toHaveAttribute("tabindex", "-1");
    await userEvent.click(screen.getByRole("tab", { name: /gamma/i }));
    expect(screen.getByRole("tab", { name: /gamma/i })).toHaveAttribute("aria-selected", "true");
    fireEvent.keyDown(screen.getByRole("tablist"), { key: "ArrowRight" });
    expect(alpha).toHaveAttribute("aria-selected", "true");
    fireEvent.keyDown(screen.getByRole("tablist"), { key: "End" });
    expect(screen.getByRole("tab", { name: /gamma/i })).toHaveAttribute("aria-selected", "true");
  });
});
