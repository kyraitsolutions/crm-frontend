import { ApiService } from "@/services";

// /integration/meta/:accountId/ads/* (backend modules/meta/ads). Money is in the ad account's
// currency, major units (₹1,234.50 is 1234.5).

export type TAdsPeriod = 7 | 30 | 90;
export type TAccountHealth = "active" | "attention" | "disabled" | "closed";
export type TDeliveryTone = "live" | "paused" | "review" | "issue" | "ended";

export type TStoredAdAccount = {
  id: string;
  accountId: string | null;
  name: string | null;
  currency: string | null;
  timezoneName: string | null;
  accountStatus: number | null;
  businessName: string | null;
  status: { label: string; health: TAccountHealth };
};

export type TAdsStatus = {
  connected: boolean;
  /** Facebook granted ads_read (or older connections already list ad accounts). */
  adsAllowed: boolean;
  /** ads_management: create, pause, change budgets. */
  canManage: boolean;
  missingScopes: string[];
  adAccounts: TStoredAdAccount[];
  activeAdAccountId: string | null;
  syncedAt: string | null;
};

export type TAdAccountDetails = {
  id: string;
  accountId: string | null;
  name: string | null;
  currency: string | null;
  timezoneName: string | null;
  status: { code: number | null; label: string; health: TAccountHealth };
  disableReason: string | null;
  amountSpent: number;
  spendCap: number | null;
  spendCapLeft: { cap: number; left: number; percentLeft: number } | null;
  balanceDue: number | null;
  isPrepay: boolean;
  paymentMethod: string | null;
  minDailyBudget: number | null;
  businessName: string | null;
  createdTime: string | null;
  manageUrl: string | null;
  billingUrl: string | null;
};

export type TAdsTotals = {
  spend: number;
  impressions: number;
  reach: number;
  clicks: number;
  leads: number;
  linkClicks: number;
  messages: number;
  engagement: number;
  ctr: number | null;
  cpc: number | null;
  cpm: number | null;
  costPerLead: number | null;
};

export type TBudget = { kind: "daily" | "lifetime"; total: number; left: number; percentLeft: number } | null;

export type TCampaignRow = {
  id: string;
  name: string;
  objective: string;
  status: { label: string; tone: TDeliveryTone };
  budget: TBudget;
  spend: number;
  results: number;
  leads: number;
  costPerLead: number | null;
};

export type TAlertKind = "spend_cap" | "campaign_budget" | "adset_budget" | "account_issue";
export type TSentAlert = { id: string; kind: TAlertKind; entityId: string | null; entityName: string | null; percentLeft: number | null; sentAt: string };

export type TAdsOverview = {
  period: TAdsPeriod;
  range: { since: string; until: string };
  account: TAdAccountDetails;
  totals: TAdsTotals;
  change: { spend: number | null; leads: number | null; clicks: number | null; impressions: number | null; costPerLead: number | null };
  daily: { date: string; spend: number; leads: number; clicks: number }[];
  campaigns: { active: number; needsAttention: number; total: number; top: TCampaignRow[] };
  alerts: TSentAlert[];
};

export type TAlertSettings = {
  enabled: boolean;
  accountThresholdPercent: number;
  campaignThresholdPercent: number;
  accountIssues: boolean;
  lastCheckedAt: string | null;
  lastCheckError: string | null;
  recent: TSentAlert[];
};

class MetaAdsApi extends ApiService {
  private base = (accountId: string) => `/integration/meta/${accountId}/ads`;

  private async doc<T>(promise: Promise<{ data: unknown }>): Promise<T> {
    const res = await promise;
    const doc = (res.data as { doc?: T })?.doc;
    if (!doc) throw new Error("Meta didn't answer as expected. Try again in a moment.");
    return doc;
  }

  status(accountId: string) {
    return this.doc<TAdsStatus>(this.request("GET", `${this.base(accountId)}/status`));
  }

  syncAdAccounts(accountId: string) {
    return this.doc<TAdsStatus>(this.request("POST", `${this.base(accountId)}/accounts/sync`, {}));
  }

  setActiveAdAccount(accountId: string, adAccountId: string) {
    return this.doc<TAdsStatus>(this.request("POST", `${this.base(accountId)}/active-account`, { adAccountId }));
  }

  adAccount(accountId: string) {
    return this.doc<TAdAccountDetails>(this.request("GET", `${this.base(accountId)}/account`));
  }

  /** Sets the spending limit (major units) or removes it (null). Needs metaAds.send. */
  saveSpendCap(accountId: string, spendCap: number | null) {
    return this.doc<TAdAccountDetails>(this.request("PUT", `${this.base(accountId)}/account/spend-cap`, { spendCap }));
  }

  overview(accountId: string, period: TAdsPeriod) {
    return this.doc<TAdsOverview>(this.request("GET", `${this.base(accountId)}/overview`, { period }));
  }

  alertSettings(accountId: string) {
    return this.doc<TAlertSettings>(this.request("GET", `${this.base(accountId)}/alerts`));
  }

  saveAlertSettings(accountId: string, body: Partial<Pick<TAlertSettings, "enabled" | "accountThresholdPercent" | "campaignThresholdPercent" | "accountIssues">>) {
    return this.doc<TAlertSettings>(this.request("PUT", `${this.base(accountId)}/alerts`, body));
  }

  checkNow(accountId: string) {
    return this.doc<TAlertSettings & { sent: number }>(this.request("POST", `${this.base(accountId)}/alerts/check`, {}));
  }
}

export const metaAdsApi = new MetaAdsApi();
