import { API_ENDPOINT_PATH } from "@/constants/api's-path";
import { ApiService } from "@/services";

export const DASHBOARD_RANGES = [
  { value: "today", label: "Today", short: "Today" },
  { value: "7d", label: "Last 7 days", short: "7D" },
  { value: "30d", label: "Last 30 days", short: "30D" },
  { value: "90d", label: "Last 90 days", short: "90D" },
] as const;
export type DashboardRange = (typeof DASHBOARD_RANGES)[number]["value"] | "custom";

/** What the page asks for: a quick range, or custom calendar days. */
export type DashboardPeriod = { range: DashboardRange; from?: string; to?: string };

export type Kpi = { value: number | null; change: number | null };

export type LeadOrigins = {
  total: number;
  /** Leads in the period with a place or channel recorded. */
  tracked: number;
  channels: { key: string; count: number; won: number }[];
  places: { city: string; region: string; country: string; countryCode: string; count: number }[];
  regions: { region: string; country: string; countryCode: string; count: number }[];
  countries: { country: string; countryCode: string; count: number }[];
  devices: { key: string; count: number }[];
  pages: { host: string; path: string; count: number }[];
  campaigns: { campaign: string; source: string; medium: string; count: number }[];
};

export type DashboardHome = {
  range: DashboardRange;
  from?: string | null;
  to?: string | null;
  tz: string;
  period: { start: string; end: string; previousStart: string };
  kpis: {
    totalLeads: Kpi;
    newToday: Kpi;
    openChats: Kpi;
    avgResponseMs: Kpi;
    whatsappSent: Kpi;
    emailOpenRate: Kpi;
    conversionRate: Kpi;
    openPipeline: Kpi;
  };
  leadsOverTime: { current: { date: string; count: number }[]; previous: { date: string; count: number }[] };
  leadsBySource: { key: string; label: string; count: number; won?: number }[];
  /** Where leads came from (older API versions don't send it). Channel / device keys: lib/lead-origin.ts. */
  leadOrigins?: LeadOrigins;
  channels?: { platform: string; open: number; unread: number; started: number }[];
  funnel: { key: string; label: string; count: number; share: number; dropFromPrevious: number | null }[];
  busiestHours: { grid: number[][]; total: number };
  recentLeads: { id: string; name: string; source: string; sourceKey: string; stage: string; createdAt: string }[];
  recentConversations: {
    id: string;
    name?: string;
    phone?: string;
    platform: string;
    status?: string;
    unread?: number;
    lastMessage: string;
    lastMessageType?: string;
    lastMessageFrom?: string;
    at: string;
  }[];
  alerts: { waitingChats: number; expiringWindows: number; failedMessages: number; overdueTasks: number; dueTodayTasks: number };
  agents: { id: string; name: string; avatar: string | null; leads: number; won: number }[];
  generatedAt: string;
};

const browserTimeZone = () => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
};

class DashboardHomeService extends ApiService {
  async load(accountId: string, period: DashboardPeriod) {
    const query = new URLSearchParams({ range: period.range, tz: browserTimeZone() });
    if (period.range === "custom" && period.from && period.to) {
      query.set("from", period.from);
      query.set("to", period.to);
    }
    const response = await this.get<DashboardHome>(
      `${API_ENDPOINT_PATH.DASHBOARD.getDashboardHomePath(accountId)}?${query.toString()}`,
    );
    return response.data.doc;
  }
}

export const dashboardHomeService = new DashboardHomeService();
