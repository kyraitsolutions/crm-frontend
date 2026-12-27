import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { FACEBOOK_PATHS } from "@/constants/routes/facebook.path";

import { activeFacebookLink, facebookGroupsFor } from "../../settings/facebook-settings-nav";
import { useMetaAdsStore } from "../../store/meta-ads.store";
import AdAccountPage from "../AdAccountPage";
import AdsOverviewPage from "../AdsOverviewPage";
import BudgetAlertsPage from "../BudgetAlertsPage";
import CampaignDetailPage from "../CampaignDetailPage";
import CampaignsPage from "../CampaignsPage";
import type { TAdAccountDetails, TAdsOverview, TAdsStatus, TAlertSettings, TCampaign, TCampaignDetail } from "../meta-ads.api";

const { perms, api, toastError, toastSuccess } = vi.hoisted(() => ({
  perms: { list: [] as string[] },
  api: {
    status: vi.fn(),
    syncAdAccounts: vi.fn(),
    setActiveAdAccount: vi.fn(),
    adAccount: vi.fn(),
    overview: vi.fn(),
    alertSettings: vi.fn(),
    saveAlertSettings: vi.fn(),
    checkNow: vi.fn(),
    saveSpendCap: vi.fn(),
    campaigns: vi.fn(),
    campaign: vi.fn(),
    setOn: vi.fn(),
    setBudget: vi.fn(),
    rename: vi.fn(),
    archive: vi.fn(),
  },
  toastError: vi.fn(),
  toastSuccess: vi.fn(),
}));

vi.mock("@/stores", () => ({ useAuthStore: (pick: (s: { accountId: string }) => unknown) => pick({ accountId: "acc1" }) }));
vi.mock("@/stores/account-access.store", () => ({ useAccountAccessStore: (pick: (s: { permissions: string[] }) => unknown) => pick({ permissions: perms.list }) }));
vi.mock("@/stores/integration.store", () => ({ useIntegrationStore: (pick: (s: { getIntegration: () => void }) => unknown) => pick({ getIntegration: vi.fn() }) }));
vi.mock("../../services/meta.service", () => ({ metaService: { connect: vi.fn() } }));
vi.mock("../meta-ads.api", () => ({ metaAdsApi: api }));
vi.mock("@/services", async (orig) => ({ ...(await orig<object>()), ToastMessageService: class { success = toastSuccess; error = toastError; } }));

const ACCOUNT_ROW = { id: "act_2", accountId: "2", name: "Studio North Ads", currency: "INR", timezoneName: "Asia/Kolkata", accountStatus: 1, businessName: "Studio North", status: { label: "Active", health: "active" as const } };
const STATUS: TAdsStatus = { connected: true, adsAllowed: true, canManage: true, missingScopes: [], adAccounts: [ACCOUNT_ROW], activeAdAccountId: "act_2", syncedAt: "2026-12-27T08:00:00Z" };

const DETAILS: TAdAccountDetails = {
  id: "act_2",
  accountId: "2",
  name: "Studio North Ads",
  currency: "INR",
  timezoneName: "Asia/Kolkata",
  status: { code: 1, label: "Active", health: "active" },
  disableReason: null,
  amountSpent: 850,
  spendCap: 1000,
  spendCapLeft: { cap: 1000, left: 150, percentLeft: 15 },
  balanceDue: 120,
  isPrepay: false,
  paymentMethod: "Visa *4242",
  minDailyBudget: 85,
  businessName: "Studio North",
  createdTime: null,
  manageUrl: null,
  billingUrl: "https://business.facebook.com/billing_hub/payment_settings?asset_id=2",
};

const OVERVIEW: TAdsOverview = {
  period: 30,
  range: { since: "2026-11-28", until: "2026-12-27" },
  account: DETAILS,
  totals: { spend: 4200, impressions: 120000, reach: 60000, clicks: 2400, leads: 84, linkClicks: 1800, messages: 0, engagement: 300, ctr: 2, cpc: 1.75, cpm: 35, costPerLead: 50 },
  change: { spend: 12.5, leads: -4, clicks: 3, impressions: 1, costPerLead: 8 },
  daily: [
    { date: "2026-12-26", spend: 140, leads: 3, clicks: 80 },
    { date: "2026-12-27", spend: 160, leads: 4, clicks: 90 },
  ],
  campaigns: {
    active: 1,
    needsAttention: 1,
    total: 2,
    top: [
      { id: "c1", name: "Spring leads", objective: "Leads", status: { label: "Active", tone: "live" }, budget: { kind: "daily", total: 500, left: 90, percentLeft: 18 }, spend: 3000, results: 70, leads: 70, costPerLead: 42.86 },
      { id: "c2", name: "Old offer", objective: "Website traffic", status: { label: "Rejected", tone: "issue" }, budget: null, spend: 1200, results: 900, leads: 0, costPerLead: null },
    ],
  },
  alerts: [{ id: "a1", kind: "campaign_budget", entityId: "c1", entityName: "Spring leads", percentLeft: 10, sentAt: new Date().toISOString() }],
};

const ALERTS: TAlertSettings = { enabled: true, accountThresholdPercent: 20, campaignThresholdPercent: 20, accountIssues: true, lastCheckedAt: new Date().toISOString(), lastCheckError: null, recent: [] };

const renderAt = (ui: React.ReactNode) => render(<MemoryRouter>{ui}</MemoryRouter>);

beforeEach(() => {
  vi.clearAllMocks();
  useMetaAdsStore.getState().reset();
  perms.list = ["facebook.view", "facebook.edit", "metaAds.view", "metaAds.create", "metaAds.edit", "metaAds.send"];
  api.status.mockResolvedValue(STATUS);
  api.overview.mockResolvedValue(OVERVIEW);
  api.adAccount.mockResolvedValue(DETAILS);
  api.alertSettings.mockResolvedValue(ALERTS);
});

describe("Facebook menu: Ads", () => {
  it("shows the Ads group only with the Meta Ads permission", () => {
    const ids = (canViewAds: boolean) => facebookGroupsFor(true, canViewAds).map((g) => g.id);
    expect(ids(true)).toEqual(["page", "ads", "leads", "content"]);
    expect(ids(false)).toEqual(["page", "leads", "content"]);
    expect(activeFacebookLink(`${FACEBOOK_PATHS.CAMPAIGNS}/c1`)?.id).toBe("campaigns");
    expect(activeFacebookLink(FACEBOOK_PATHS.BUDGET_ALERTS)?.id).toBe("budget-alerts");
  });
});

describe("Ads setup steps", () => {
  it("asks to reconnect when Facebook hasn't allowed ads", async () => {
    api.status.mockResolvedValue({ ...STATUS, adsAllowed: false, adAccounts: [], activeAdAccountId: null, missingScopes: ["ads_read", "ads_management"] });
    renderAt(<AdsOverviewPage />);
    expect(await screen.findByRole("heading", { name: "Allow Kyra to manage your Meta ads" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Reconnect Facebook/ })).toBeInTheDocument();
    expect(screen.getByText(/ads_read, ads_management/)).toBeInTheDocument();
    expect(api.overview).not.toHaveBeenCalled();
  });

  it("lets the client choose an ad account when none is chosen", async () => {
    api.status.mockResolvedValue({ ...STATUS, activeAdAccountId: null });
    api.setActiveAdAccount.mockResolvedValue(STATUS);
    renderAt(<AdsOverviewPage />);
    await userEvent.click(await screen.findByRole("button", { name: "Use this account" }));
    expect(api.setActiveAdAccount).toHaveBeenCalledWith("acc1", "act_2");
    expect(await screen.findByText("Old offer")).toBeInTheDocument();
  });
});

describe("Ads overview", () => {
  it("shows spend, leads, money left, campaigns and alerts", async () => {
    renderAt(<AdsOverviewPage />);
    expect(await screen.findByText("Old offer")).toBeInTheDocument();
    expect(screen.getByText("Leads from ads")).toBeInTheDocument();
    expect(screen.getByText("Left under spending limit")).toBeInTheDocument();
    expect(screen.getByText(/Only .*150.* is left under the spending limit/)).toBeInTheDocument();
    expect(screen.getByText(/1 campaign needs attention/)).toBeInTheDocument();
    expect(screen.getByText("Rejected")).toBeInTheDocument();
    const alerts = screen.getByRole("region", { name: "Budget alerts" });
    expect(within(alerts).getByText(/10% left/)).toBeInTheDocument();
  });

  it("reloads for another period", async () => {
    renderAt(<AdsOverviewPage />);
    await screen.findByText("Old offer");
    await userEvent.click(screen.getByRole("radio", { name: "7 days" }));
    await waitFor(() => expect(api.overview).toHaveBeenLastCalledWith("acc1", 7));
  });

  it("offers Reconnect when the Facebook token expired", async () => {
    api.overview.mockRejectedValue({ message: "The Facebook connection has expired.", code: "META_TOKEN_EXPIRED", status: 400 });
    renderAt(<AdsOverviewPage />);
    expect(await screen.findByText("The Facebook connection has expired.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Reconnect Facebook/ })).toBeInTheDocument();
  });
});

describe("Ad account", () => {
  it("changes the spending limit, refusing one below what is spent", async () => {
    api.saveSpendCap.mockResolvedValue({ ...DETAILS, spendCap: 5000, spendCapLeft: { cap: 5000, left: 4150, percentLeft: 83 } });
    renderAt(<AdAccountPage />);
    await userEvent.click(await screen.findByRole("button", { name: /Change limit/ }));
    const input = screen.getByLabelText(/Limit \(INR\)/);
    await userEvent.clear(input);
    await userEvent.type(input, "500");
    await userEvent.click(screen.getByRole("button", { name: "Save limit" }));
    expect(screen.getByText(/already spent/)).toBeInTheDocument();
    expect(api.saveSpendCap).not.toHaveBeenCalled();
    await userEvent.clear(input);
    await userEvent.type(input, "5000");
    await userEvent.click(screen.getByRole("button", { name: "Save limit" }));
    await waitFor(() => expect(api.saveSpendCap).toHaveBeenCalledWith("acc1", 5000));
  });

  it("hides the limit button without the publish permission", async () => {
    perms.list = ["facebook.view", "metaAds.view"];
    renderAt(<AdAccountPage />);
    expect(await screen.findByText("Visa *4242")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Change limit/ })).not.toBeInTheDocument();
  });
});

describe("Budget alerts", () => {
  it("turns alerts off and checks now", async () => {
    api.saveAlertSettings.mockResolvedValue({ ...ALERTS, enabled: false });
    api.checkNow.mockResolvedValue({ ...ALERTS, sent: 2 });
    renderAt(<BudgetAlertsPage />);
    await userEvent.click(await screen.findByRole("button", { name: /Check now/ }));
    await waitFor(() => expect(toastSuccess).toHaveBeenCalledWith("2 new alerts sent"));
    await userEvent.click(screen.getByRole("switch", { name: "Low-budget alerts" }));
    await waitFor(() => expect(api.saveAlertSettings).toHaveBeenCalledWith("acc1", { enabled: false }));
  });
});

const CAMPAIGN = (over: Partial<TCampaign> = {}): TCampaign => ({
  id: "120001",
  name: "Spring leads",
  objective: "Leads",
  objectiveCode: "OUTCOME_LEADS",
  status: { label: "Active", tone: "live" },
  isOn: true,
  budget: { kind: "daily", total: 500, left: 90, percentLeft: 18 },
  startTime: "2026-12-01T00:00:00+0530",
  stopTime: null,
  createdTime: "2026-12-01T00:00:00+0530",
  spend: 3000,
  impressions: 90000,
  clicks: 1500,
  ctr: 1.67,
  result: { label: "Leads", value: 70 },
  costPerResult: 42.86,
  ...over,
});

describe("Campaigns", () => {
  beforeEach(() => {
    api.campaigns.mockResolvedValue({
      period: 30,
      range: { since: "2026-11-28", until: "2026-12-27" },
      currency: "INR",
      totals: OVERVIEW.totals,
      campaigns: [CAMPAIGN(), CAMPAIGN({ id: "120002", name: "Winter offer", isOn: false, status: { label: "Paused", tone: "paused" } })],
    });
  });

  it("lists campaigns, pauses one and filters", async () => {
    api.setOn.mockResolvedValue({ id: "120001", status: "PAUSED" });
    renderAt(<CampaignsPage />);
    expect(await screen.findByRole("link", { name: "Winter offer" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("switch", { name: "Pause campaign Spring leads" }));
    await waitFor(() => expect(api.setOn).toHaveBeenCalledWith("acc1", "120001", false));
    await userEvent.click(screen.getByRole("radio", { name: "Needs attention" }));
    await waitFor(() => expect(api.campaigns).toHaveBeenLastCalledWith("acc1", { period: 30, status: "issues" }));
  });

  it("can't turn a campaign on without the publish permission, but can pause", async () => {
    perms.list = ["facebook.view", "metaAds.view", "metaAds.edit"];
    renderAt(<CampaignsPage />);
    expect(await screen.findByRole("switch", { name: "Turn on campaign Winter offer" })).toBeDisabled();
    expect(screen.getByRole("switch", { name: "Pause campaign Spring leads" })).toBeEnabled();
  });

  it("changes a campaign budget from the row menu", async () => {
    api.setBudget.mockResolvedValue({ id: "120001", kind: "daily", amount: 800 });
    renderAt(<CampaignsPage />);
    await userEvent.click(await screen.findByRole("button", { name: "More for Spring leads" }));
    await userEvent.click(await screen.findByRole("menuitem", { name: /Change budget/ }));
    const input = screen.getByLabelText(/Budget \(INR\)/);
    await userEvent.clear(input);
    await userEvent.type(input, "800");
    await userEvent.click(screen.getByRole("button", { name: "Save budget" }));
    await waitFor(() => expect(api.setBudget).toHaveBeenCalledWith("acc1", "120001", 800));
  });
});

describe("Campaign page", () => {
  const DETAIL: TCampaignDetail = {
    period: 30,
    range: { since: "2026-11-28", until: "2026-12-27" },
    currency: "INR",
    campaign: { ...CAMPAIGN(), bidStrategy: null, specialAdCategories: [] },
    totals: OVERVIEW.totals,
    daily: OVERVIEW.daily,
    adSets: [
      {
        id: "230001",
        name: "Lucknow women 25+",
        status: { label: "Active", tone: "live" },
        isOn: true,
        budget: null,
        optimization: "LEAD_GENERATION",
        destination: "ON_AD",
        startTime: "2026-12-01T00:00:00+0530",
        endTime: null,
        audience: { age: "25–65+", gender: "Women", locations: ["Lucknow +25 km"], interests: ["Interior design"], placements: "Facebook, Instagram", advantage: false },
        spend: 3000,
        result: { label: "Leads", value: 70 },
        costPerResult: 42.86,
      },
    ],
    ads: [
      {
        id: "340001",
        name: "Living room photo",
        adSetId: "230001",
        status: { label: "Rejected", tone: "issue" },
        isOn: true,
        rejectedBecause: ["Ads can't imply personal attributes."],
        thumbnail: null,
        headline: "Free design consultation",
        text: "Redo your living room this spring.",
        callToAction: "SIGN_UP",
        previewUrl: null,
        spend: 0,
        result: { label: "Leads", value: 0 },
        costPerResult: null,
        ctr: null,
      },
    ],
  };

  it("shows ad sets with their audience and why an ad was rejected", async () => {
    api.campaign.mockResolvedValue(DETAIL);
    render(
      <MemoryRouter initialEntries={[`${FACEBOOK_PATHS.CAMPAIGNS}/120001`]}>
        <Routes>
          <Route path={`${FACEBOOK_PATHS.CAMPAIGNS}/:campaignId`} element={<CampaignDetailPage />} />
        </Routes>
      </MemoryRouter>,
    );
    expect(await screen.findByText("Lucknow women 25+")).toBeInTheDocument();
    expect(api.campaign).toHaveBeenCalledWith("acc1", "120001", 30);
    expect(screen.getByText(/Age 25–65\+ · Women · Lucknow \+25 km/)).toBeInTheDocument();
    expect(screen.getByText("Interior design")).toBeInTheDocument();
    expect(screen.getByText("Why Meta rejected it")).toBeInTheDocument();
    expect(screen.getByText("Ads can't imply personal attributes.")).toBeInTheDocument();
    expect(screen.getByText("Sign up")).toBeInTheDocument();
    expect(screen.getByText(/1 ad was rejected/)).toBeInTheDocument();
  });
});
