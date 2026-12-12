import { ApiService } from "@/services";

// GET /whatsapp/account/:accountId/overview?days=7|30|90&tz=… (backend whatsapp-overview.service).

export type TOverviewPeriod = 7 | 30 | 90;

type TCounts = {
  sent: number;
  delivered: number;
  read: number;
  failed: number;
  received: number;
  deliveredRate: number | null;
  readRate: number | null;
  failedRate: number | null;
};

export type TWhatsAppOverview = {
  checkedAt: string;
  period: { days: TOverviewPeriod; from: string; to: string; timezone: string };
  account: {
    integrationId: string;
    connectedAt: string | null;
    isConnected: boolean;
    webhookSubscribed: boolean;
    /** Newest customer message on WhatsApp, any time. */
    lastInboundAt: string | null;
    /** Kyra asks Meta at most every 5 minutes (or on "Check now"); `error` when a call failed. */
    live: { checkedAt: string | null; ok: boolean; error: string | null };
    onboardingCompleted: boolean;
    lastProfileSyncAt: string | null;
    phone: {
      id: string | null;
      display: string | null;
      verifiedName: string | null;
      qualityRating: string | null;
      messagingLimitTier: string | null;
      accountMode: string | null;
      nameStatus: string | null;
      codeVerificationStatus: string | null;
      newNameStatus: string | null;
      platformType: string | null;
      status: string | null;
      throughputLevel: string | null;
      isOfficialBusinessAccount: boolean;
      isOnBizApp: boolean;
    };
    business: { id: string | null; name: string | null };
    waba: { id: string | null; name: string | null; timezone: string | null; marketingMessagesStatus: string | null };
    profile: { about: string; description: string; email: string; address: string; websites: string[]; vertical: string; profilePictureUrl: string };
  };
  messages: { current: TCounts; previous: TCounts; trend: { date: string; sent: number; received: number }[] };
  chats: { started: number; replyWindowOpen: number };
  templates: { total: number; approved: number; pending: number; rejected: number; paused: number; draft: number };
  cannedReplies: number;
  campaigns: { id: string; name: string; status: string; recipients: number; sent: number; delivered: number; read: number; replied: number; failed: number; createdAt: string }[];
};

class WhatsAppOverviewApi extends ApiService {
  async fetchOverview(accountId: string, days: TOverviewPeriod, refresh = false) {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
    const res = await this.request("GET", `/whatsapp/account/${accountId}/overview`, { days, tz, ...(refresh ? { refresh: 1 } : {}) });
    const doc = (res.data as { doc?: TWhatsAppOverview })?.doc;
    // An old or partial answer (e.g. the API not updated yet) must show the error state, not crash the page.
    if (!doc?.account?.phone || !doc?.messages?.current || !doc?.templates) {
      throw { status: 502, message: "The overview couldn't be read. Refresh the page, or try again in a minute." };
    }
    return { ...doc, account: { ...doc.account, live: doc.account.live ?? { checkedAt: null, ok: true, error: null } } } as TWhatsAppOverview;
  }

  /** Re-subscribe Kyra to the WABA so customer messages arrive again. */
  async resubscribeWebhook(accountId: string) {
    const res = await this.request("POST", `/whatsapp/account/${accountId}/webhook/subscribe`, {});
    return (res.data as { doc?: { webhookSubscribed: boolean } })?.doc ?? null;
  }
}

export const whatsappOverviewApi = new WhatsAppOverviewApi();
