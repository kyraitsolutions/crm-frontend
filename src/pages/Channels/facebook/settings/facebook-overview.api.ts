import { ApiService } from "@/services";

// GET /integration/meta/:accountId/overview?period=7|30|90&tz=… (backend MetaPageService.getOverview).

export type TFacebookPeriod = 7 | 30 | 90;

export type TFacebookOverview = {
  checkedAt: string;
  period: TFacebookPeriod;
  timezone: string;
  pages: {
    id: string;
    name: string;
    picture: string | null;
    category: string | null;
    link: string | null;
    active: boolean;
    webhookSubscribed: boolean;
    instagram: { id: string; username: string | null } | null;
    /** Leads Kyra received from this Page in the period. */
    leads: number;
  }[];
  leads: {
    current: number;
    previous: number;
    change: number | null;
    daily: { date: string; leads: number }[];
    unassigned: number;
  };
  forms: {
    activePageId: string | null;
    total: number;
    active: number;
    items: { id: string; name: string; status: string | null; metaLeads: number; leads: number; createdTime: string | null }[];
    warning: string | null;
  };
  recent: { id: string; name: string | null; email: string | null; pageName: string | null; formName: string | null; createdAt: string | null }[];
};

class FacebookOverviewApi extends ApiService {
  async fetchOverview(accountId: string, period: TFacebookPeriod) {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
    const res = await this.request("GET", `/integration/meta/${accountId}/overview`, { period, tz });
    const doc = (res.data as { doc?: TFacebookOverview })?.doc;
    // An old or partial answer (the API not updated yet) must show the error state, not crash the page.
    if (!doc || !Array.isArray(doc.pages) || !doc.leads || !doc.forms) throw new Error("The Facebook overview couldn't be loaded. Try again in a moment.");
    return { ...doc, recent: doc.recent ?? [] };
  }
}

export const facebookOverviewApi = new FacebookOverviewApi();
