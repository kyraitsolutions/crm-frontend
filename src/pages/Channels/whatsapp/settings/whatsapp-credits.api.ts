import { ApiService } from "@/services";

// GET /whatsapp/account/:accountId/credits?days=7|30|90&tz=…&refresh=1, and the balance entries
// (backend modules/whatsapp/credits). Spend comes from Meta; "left" is worked out from the
// top-ups and Billing Hub balances the workspace records, because Meta has no balance API.

export type TCreditPeriod = 7 | 30 | 90;

export type TSpendTotals = { cost: number; chargedMessages: number; freeMessages: number; avgCostPerMessage: number | null };

export type TCreditEntry = {
  id: string;
  kind: "topup" | "balance";
  amount: number;
  currency: string;
  at: string;
  note: string;
  createdByName: string;
  createdAt: string;
};

export type TWhatsAppCredits = {
  checkedAt: string;
  currency: string;
  period: { days: TCreditPeriod; from: string; to: string; timezone: string };
  /** `ok: false` with `error` when Meta couldn't be asked; `costAvailable: false` on a partner's credit line. */
  meta: { ok: boolean; error: string | null; fetchedAt: string | null; cached: boolean; costAvailable: boolean };
  balance: {
    left: number | null;
    opening: number;
    added: number;
    spent: number | null;
    countedFrom: string;
    anchor: "balance" | "first_topup";
    partial: boolean;
    dailyAverage: number | null;
    daysLeft: number | null;
    status: "ok" | "low" | "empty" | "unknown";
    lastTopUp: { amount: number; at: string } | null;
    remainingShare: number | null;
  } | null;
  spend: {
    current: TSpendTotals;
    previous: TSpendTotals;
    costChange: number | null;
    byCategory: { key: string; label: string; cost: number; chargedMessages: number; freeMessages: number; share: number; avgCost: number | null }[];
    byCountry: { country: string; cost: number; messages: number }[];
    daily: { date: string; cost: number; messages: number; byCategory: Record<string, number> }[];
  } | null;
  entries: TCreditEntry[];
  entriesInOtherCurrency: number;
  billingHubUrl: string;
};

export type TNewCreditEntry = { kind: "topup" | "balance"; amount: number; at: string; note?: string; currency: string };

class WhatsAppCreditsApi extends ApiService {
  async fetchCredits(accountId: string, days: TCreditPeriod, refresh = false) {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
    const res = await this.request("GET", `/whatsapp/account/${accountId}/credits`, { days, tz, ...(refresh ? { refresh: 1 } : {}) });
    const doc = (res.data as { doc?: TWhatsAppCredits })?.doc;
    // An old or partial answer (API not deployed yet) shows the error state instead of crashing.
    if (!doc?.meta || !Array.isArray(doc.entries) || !doc.currency) {
      throw { status: 502, message: "Credits couldn't be read. Refresh the page, or try again in a minute." };
    }
    return doc;
  }

  async addEntry(accountId: string, entry: TNewCreditEntry) {
    const res = await this.request("POST", `/whatsapp/account/${accountId}/credits/entries`, entry);
    return (res.data as { doc?: TCreditEntry })?.doc ?? null;
  }

  async removeEntry(accountId: string, entryId: string) {
    await this.request("DELETE", `/whatsapp/account/${accountId}/credits/entries/${entryId}`);
  }
}

export const whatsappCreditsApi = new WhatsAppCreditsApi();
