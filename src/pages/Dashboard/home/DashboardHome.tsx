import {
  CircleAlert,
  Gauge,
  Inbox,
  MailOpen,
  MessageCircle,
  RefreshCw,
  Target,
  Timer,
  TrendingUp,
  UserPlus,
  Users,
} from "lucide-react";
import { useMemo } from "react";
import { useParams, useSearchParams } from "react-router-dom";

import { EMAIL_MARKETING_PATHS } from "@/constants/routes/email-marketing.path";
import { LEADS_PATHS } from "@/constants/routes/leads.path";
import { LIVE_CHAT_PATHS } from "@/constants/routes/livechat.path";
import { WHATSAPP_MARKETING_PATHS } from "@/constants/routes/whatsapp-marketing.path";
import { cn } from "@/lib/utils";
import { PERMISSIONS, hasPermission } from "@/rbac";
import { useAuthStore } from "@/stores";
import { useAccountAccessStore } from "@/stores/account-access.store";

import { AgentPerformanceCard, AlertsCard, RecentConversationsCard, RecentLeadsCard } from "./components/dashboard-lists";
import { BusiestHoursCard, ChannelsCard, LeadFunnelCard, LeadsBySourceCard, LeadsOverTimeCard } from "./components/dashboard-charts";
import { KpiCard, type KpiCardProps } from "./components/kpi-card";
import { LeadChannelsCard, LeadLocationsCard, LeadPagesCard } from "./components/lead-origin-cards";
import { KyraDateRangePicker, presetRange, type DatePresetId } from "@/components/kyra";

import { DASHBOARD_RANGES, type DashboardPeriod, type DashboardRange } from "./dashboard-home.service";
import { CARD, MUTED, formatCount, formatExact, formatDuration, formatPercent, timeAgo } from "./dashboard-home.utils";
import { useDashboardHome } from "./use-dashboard-home";

type QuickRange = (typeof DASHBOARD_RANGES)[number]["value"];
const isQuick = (value: string | null): value is QuickRange => DASHBOARD_RANGES.some((r) => r.value === value);
const isDay = (value: string | null): value is string => !!value && /^\d{4}-\d{2}-\d{2}$/.test(value);
/** Calendar presets that are the same as a quick button. */
const QUICK_FROM_PRESET: Partial<Record<DatePresetId, QuickRange>> = { today: "today", "7d": "7d", "30d": "30d", "90d": "90d" };
const PRESET_FOR_QUICK: Record<QuickRange, DatePresetId> = { today: "today", "7d": "7d", "30d": "30d", "90d": "90d" };

/** Dashboard home (Figma "N4 Dashboard" · desktop 1440 / tablet 834 / phone 390). */
export default function DashboardHome() {
  const params = useParams();
  const storeAccountId = useAuthStore((s) => s.accountId);
  const accountName = useAuthStore((s) => s.accountName);
  const accountId = params.accountId || storeAccountId || "";
  const permissions = useAccountAccessStore((s) => s.permissions) ?? [];

  const [search, setSearch] = useSearchParams();
  // ?range=7d, or ?range=custom&from=2026-11-01&to=2026-11-30 (shareable, survives refresh).
  const rawRange = search.get("range");
  const customFrom = search.get("from");
  const customTo = search.get("to");
  const period: DashboardPeriod =
    rawRange === "custom" && isDay(customFrom) && isDay(customTo)
      ? { range: "custom", from: customFrom, to: customTo }
      : { range: isQuick(rawRange) ? rawRange : "30d" };
  const range: DashboardRange = period.range;

  const setPeriod = (next: DashboardPeriod) => {
    const params = new URLSearchParams(search);
    params.delete("from");
    params.delete("to");
    if (next.range === "30d") params.delete("range");
    else params.set("range", next.range);
    if (next.range === "custom" && next.from && next.to) {
      params.set("from", next.from);
      params.set("to", next.to);
    }
    setSearch(params, { replace: true });
  };
  const setRange = (value: QuickRange) => setPeriod({ range: value });
  // The calendar shows the current period; a preset equal to a quick button selects that button.
  const calendarValue = period.range === "custom" ? { from: period.from!, to: period.to! } : presetRange(PRESET_FOR_QUICK[period.range as QuickRange]);

  const { status, data, reload } = useDashboardHome(accountId, period);
  const loading = status === "loading";
  const dimmed = loading && !!data;

  const can = (permission: string) => hasPermission(permissions, permission);
  const links = useMemo(
    () => ({
      leads: can(PERMISSIONS.LEADS.VIEW) ? LEADS_PATHS.getList(accountId) : null,
      lead: can(PERMISSIONS.LEADS.VIEW) ? (id: string) => LEADS_PATHS.getLeadDetail(accountId, id) : null,
      inbox: can(PERMISSIONS.LIVE_CHAT.VIEW)
        ? (conversationId?: string) =>
            conversationId ? `${LIVE_CHAT_PATHS.getInbox(accountId)}?conversation=${conversationId}` : LIVE_CHAT_PATHS.getInbox(accountId)
        : null,
      whatsapp: can(PERMISSIONS.WHATSAPP_MARKETING.VIEW) ? WHATSAPP_MARKETING_PATHS.campaigns(accountId) : null,
      email: can(PERMISSIONS.EMAIL_MARKETING.VIEW) ? EMAIL_MARKETING_PATHS.campaigns(accountId) : null,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [accountId, permissions],
  );

  const compareLabel = range === "today" ? "vs yesterday" : "vs previous period";
  const k = data?.kpis;
  const showSkeleton = loading && !data;

  const kpis: KpiCardProps[] = [
    { label: "Total leads", value: formatCount(k?.totalLeads.value), exact: formatExact(k?.totalLeads.value), icon: Users, tone: "text-[var(--ky-primary-text)]", change: k?.totalLeads.change ?? null, compareLabel, to: links.leads },
    { label: "New today", value: k?.newToday.value ? `+${formatCount(k.newToday.value)}` : formatCount(k?.newToday.value), exact: k?.newToday.value ? `+${formatExact(k.newToday.value)}` : undefined, icon: UserPlus, tone: "text-emerald-500", change: k?.newToday.change ?? null, compareLabel: "vs this time yesterday", to: links.leads },
    { label: "Open chats", value: formatCount(k?.openChats.value), exact: formatExact(k?.openChats.value), icon: Inbox, tone: "text-sky-500", change: null, caption: "Open right now", compareLabel, to: links.inbox?.() ?? null },
    { label: "Avg response", value: formatDuration(k?.avgResponseMs.value), icon: Timer, tone: "text-amber-500", change: k?.avgResponseMs.change ?? null, lowerIsBetter: true, caption: k?.avgResponseMs.value == null ? "No replies by a teammate yet" : undefined, compareLabel },
    { label: "WhatsApp sent", value: formatCount(k?.whatsappSent.value), exact: formatExact(k?.whatsappSent.value), icon: MessageCircle, tone: "text-emerald-500", change: k?.whatsappSent.change ?? null, compareLabel, to: links.whatsapp },
    { label: "Email open rate", value: formatPercent(k?.emailOpenRate.value), icon: MailOpen, tone: "text-violet-500", change: k?.emailOpenRate.change ?? null, unit: "pts", caption: k?.emailOpenRate.value == null ? "No campaign emails sent" : undefined, compareLabel, to: links.email },
    { label: "Conversion", value: formatPercent(k?.conversionRate.value), icon: Target, tone: "text-rose-500", change: k?.conversionRate.change ?? null, unit: "pts", caption: k?.conversionRate.value == null ? "No leads in this period" : undefined, compareLabel },
    { label: "Open pipeline", value: formatCount(k?.openPipeline.value), exact: formatExact(k?.openPipeline.value), icon: TrendingUp, tone: "text-[var(--ky-info)]", change: null, caption: "Leads in open stages", compareLabel, to: links.leads },
  ];

  return (
    <div className="min-h-full bg-[var(--ky-bg-canvas)] px-4 py-6 sm:px-6 lg:px-8">
      <div className="@container">
        {/* Header: title, workspace, range */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <h1 className="flex items-center gap-2 text-xl font-semibold text-[var(--ky-text)]">
              <Gauge className="size-5 text-[var(--ky-text-secondary)]" aria-hidden />
              Dashboard
            </h1>
            <p className={cn("mt-1 truncate text-sm", MUTED)}>
              Here's what's happening{accountName ? ` in ${accountName}` : ""}.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div role="radiogroup" aria-label="Date range" className="inline-flex rounded-lg border border-[var(--ky-border)] bg-[var(--ky-bg-surface)] p-0.5">
              {DASHBOARD_RANGES.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  role="radio"
                  aria-checked={range === option.value}
                  aria-label={option.label}
                  onClick={() => setRange(option.value)}
                  className={cn(
                    "h-8 rounded-md px-3 text-sm font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]",
                    range === option.value
                      ? "bg-[var(--ky-primary-subtle)] text-[var(--ky-primary-text)]"
                      : "text-[var(--ky-text-secondary)] hover:text-[var(--ky-text)]",
                  )}
                >
                  <span className="sm:hidden">{option.short}</span>
                  <span className="hidden sm:inline">{option.label}</span>
                </button>
              ))}
            </div>
            <KyraDateRangePicker
              label="Dashboard dates"
              value={calendarValue}
              maxDays={366}
              align="end"
              emptyLabel="Pick dates"
              triggerClassName={cn(range === "custom" && "border-[var(--ky-primary-subtle-border)] bg-[var(--ky-primary-subtle)] text-[var(--ky-primary-text)]")}
              onChange={(value, preset) => {
                const quick = preset ? QUICK_FROM_PRESET[preset] : undefined;
                if (quick) setRange(quick);
                else if (value.from && value.to) setPeriod({ range: "custom", from: value.from, to: value.to });
              }}
            />
            <button
              type="button"
              onClick={() => void reload()}
              disabled={loading}
              title={data ? `Updated ${timeAgo(data.generatedAt).toLowerCase()}` : "Refresh"}
              className="inline-flex h-9 items-center gap-2 rounded-lg border border-[var(--ky-border)] bg-[var(--ky-bg-surface)] px-3 text-sm font-medium text-[var(--ky-text)] outline-none transition-colors hover:bg-[var(--ky-bg-surface-sunken)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)] disabled:opacity-60"
            >
              <RefreshCw className={cn("size-4", loading && "animate-spin")} aria-hidden />
              <span className="hidden sm:inline">Refresh</span>
              <span className="sr-only sm:hidden">Refresh</span>
            </button>
          </div>
        </div>

        {status === "error" && (
          <div role="alert" className={cn(CARD, "mt-6 flex flex-wrap items-center gap-3 border-[var(--ky-danger)] p-4")}>
            <CircleAlert className="size-5 text-[var(--ky-danger)]" aria-hidden />
            <p className="flex-1 text-sm text-[var(--ky-text)]">
              {data ? "Couldn't refresh the dashboard. Showing the last numbers loaded." : "Couldn't load the dashboard."}
            </p>
            <button
              type="button"
              onClick={() => void reload()}
              className="inline-flex h-9 items-center gap-2 rounded-lg bg-[var(--ky-brand-solid)] px-3 text-sm font-medium text-[var(--ky-brand-on-solid)] outline-none hover:bg-[var(--ky-primary-hover)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]"
            >
              <RefreshCw className="size-4" aria-hidden /> Try again
            </button>
          </div>
        )}

        {/* KPIs: 2 columns on phones, 4 from tablet */}
        <section aria-label="Key numbers" aria-busy={loading} className={cn("mt-6 grid grid-cols-2 gap-3 transition-opacity @3xl:grid-cols-4 @3xl:gap-4 @8xl:grid-cols-8", dimmed && "opacity-60")}>
          {kpis.map((kpi) => (
            <KpiCard key={kpi.label} {...kpi} loading={showSkeleton || (status === "error" && !data)} />
          ))}
        </section>

        {data ? (
          <>
            {/* Two columns from tablet; three on wide screens, with the trend across two. */}
            <div className="mt-4 grid gap-4 @3xl:grid-cols-2 @8xl:grid-cols-3">
              <LeadsOverTimeCard data={data} dimmed={dimmed} compareLabel={compareLabel} className="@8xl:col-span-2" />
              <LeadsBySourceCard data={data} dimmed={dimmed} compareLabel={compareLabel} />
              <LeadFunnelCard data={data} dimmed={dimmed} compareLabel={compareLabel} />
              <BusiestHoursCard data={data} dimmed={dimmed} compareLabel={compareLabel} />
              <ChannelsCard
                data={data}
                dimmed={dimmed}
                compareLabel={compareLabel}
                className="@3xl:col-span-2 @8xl:col-span-1"
                inboxFor={links.inbox ? (platform) => `${links.inbox!()}?channel=${platform}` : null}
              />
            </div>
            {/* Where leads come from: channel, place (from the IP), pages, devices, campaigns. */}
            <div className="mt-4 grid gap-4 @3xl:grid-cols-2 @8xl:grid-cols-3">
              <LeadChannelsCard data={data} dimmed={dimmed} />
              <LeadLocationsCard data={data} dimmed={dimmed} />
              <LeadPagesCard data={data} dimmed={dimmed} className="@3xl:col-span-2 @8xl:col-span-1" />
            </div>
            <div className="mt-4 grid gap-4 @2xl:grid-cols-2 @6xl:grid-cols-4">
              <RecentLeadsCard data={data} links={links} dimmed={dimmed} />
              <RecentConversationsCard data={data} links={links} dimmed={dimmed} />
              <AlertsCard data={data} links={links} dimmed={dimmed} />
              <AgentPerformanceCard data={data} dimmed={dimmed} />
            </div>
          </>
        ) : (
          showSkeleton && (
            <div className="mt-4 grid gap-4 @3xl:grid-cols-2" aria-hidden>
              {Array.from({ length: 4 }, (_, i) => (
                <div key={i} className={cn(CARD, "h-72 animate-pulse")} />
              ))}
            </div>
          )
        )}
        {data && <p className={cn("mt-6 text-center text-xs", MUTED)}>Numbers refresh every minute · times in {data.tz.replace(/_/g, " ")}</p>}
      </div>
    </div>
  );
}

