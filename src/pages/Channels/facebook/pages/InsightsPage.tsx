import { BarChart3, ChartColumn, ChartSpline, Eye, Heart, MousePointerClick, Star, UserPlus, Users, type LucideIcon } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { ChartCard, ChartEmpty } from "@/pages/Dashboard/home/components/chart-card";
import { shortDay } from "@/pages/Dashboard/home/dashboard-home.utils";
import { WA_CARD, WhatsAppPageHeader, WhatsAppStateCard } from "@/pages/Channels/whatsapp/settings/WhatsAppPageHeader";
import { ToastMessageService } from "@/services";
import { useAuthStore } from "@/stores";
import type { ApiError } from "@/types";

import { PeriodPicker } from "../settings/facebook-cards";
import { FacebookNotice, FacebookPageSwitcher, formatDate, formatNumber, MUTED, RefreshButton } from "../settings/facebook-ui";
import { useMetaPageStore } from "../store/meta-page.store";
import type { TFacebookInsightSeries } from "../types/meta-page.type";
import { useActiveFacebookPage } from "../utils/pages";

// Settings › Facebook › Insights (read_insights): the Page's audience now (followers, rating) and,
// for the last 7 / 30 / 90 days, content views, viewers, engagement, Page visits and followers as
// Facebook reports them. Pick a figure to see it per day.

const toast = new ToastMessageService();

const ICONS: Record<string, LucideIcon> = {
  page_media_view: Eye,
  page_total_media_view_unique: Users,
  page_post_engagements: MousePointerClick,
  page_views_total: BarChart3,
  page_follows: UserPlus,
};

const headlineHint = (metric: TFacebookInsightSeries, days: number) =>
  metric.kind === "sum" ? `Total, last ${days} days` : metric.kind === "average" ? "Average per day" : "On the last day";

function SnapshotTile({ icon: Icon, label, value, hint }: { icon: LucideIcon; label: string; value: string; hint?: string }) {
  return (
    <div className={cn(WA_CARD, "flex min-w-0 flex-col gap-2 p-4 sm:p-5")}>
      <p className={cn("flex items-center gap-2 text-[13px] font-medium", MUTED)}>
        <Icon className="size-4" aria-hidden /> {label}
      </p>
      <p className="truncate text-2xl font-semibold leading-8 tabular-nums text-[var(--ky-text)]">{value}</p>
      {hint && <p className={cn("text-xs", MUTED)}>{hint}</p>}
    </div>
  );
}

/** A figure for the range; selecting it shows its daily chart below. */
function MetricTile({ metric, days, selected, onSelect }: { metric: TFacebookInsightSeries; days: number; selected: boolean; onSelect: () => void }) {
  const Icon = ICONS[metric.name] ?? ChartColumn;
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      className={cn(
        WA_CARD,
        "flex min-w-0 cursor-pointer flex-col gap-2 p-4 text-left outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-[var(--ky-ring)] sm:p-5",
        selected ? "border-[var(--ky-brand-solid)] ring-1 ring-[var(--ky-brand-solid)]" : "hover:border-[var(--ky-border-strong)]",
      )}
    >
      <span className={cn("flex items-center gap-2 text-[13px] font-medium", MUTED)}>
        <Icon className="size-4" aria-hidden /> {metric.title}
      </span>
      <span className="truncate text-2xl font-semibold leading-8 tabular-nums text-[var(--ky-text)]">
        {metric.headline == null ? "—" : formatNumber(metric.headline)}
      </span>
      <span className={cn("text-xs", MUTED)}>{metric.error ? "Not available from Facebook" : headlineHint(metric, days)}</span>
    </button>
  );
}

function DayTooltip({ active, payload, title }: { active?: boolean; payload?: { payload: { date: string; value: number } }[]; title: string }) {
  const point = payload?.[0]?.payload;
  if (!active || !point) return null;
  return (
    <div className="rounded-lg border border-[var(--ky-border)] bg-[var(--ky-bg-surface-raised,var(--ky-bg-surface))] px-3 py-2 text-xs shadow-[var(--ky-shadow-md)]">
      <p className="font-medium text-[var(--ky-text)]">{shortDay(point.date)}</p>
      <p className={MUTED}>
        {formatNumber(point.value)} {title.toLowerCase()}
      </p>
    </div>
  );
}

function MetricChart({ metric, days }: { metric: TFacebookInsightSeries; days: number }) {
  const Icon = ICONS[metric.name] ?? ChartSpline;
  const empty = metric.series.length === 0;
  return (
    <ChartCard
      title={`${metric.title} per day`}
      icon={Icon}
      headline={metric.headline == null ? "—" : formatNumber(metric.headline)}
      hint={`${metric.description}. ${headlineHint(metric, days)}.`}
    >
      {empty ? (
        <ChartEmpty icon={Icon} text={metric.error || "Facebook has no figures for this period yet."} />
      ) : (
        <>
          <div className="h-64" role="img" aria-label={`${metric.title} per day over the last ${days} days`}>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={metric.series} margin={{ top: 4, right: 4, bottom: 0, left: -16 }}>
                <defs>
                  <linearGradient id="ky-fb-insight" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--ky-brand-solid)" stopOpacity={0.22} />
                    <stop offset="100%" stopColor="var(--ky-brand-solid)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke="var(--ky-border)" strokeDasharray="3 3" />
                <XAxis dataKey="date" tickFormatter={shortDay} tick={{ fontSize: 11, fill: "var(--ky-text-secondary)" }} tickLine={false} axisLine={false} minTickGap={24} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "var(--ky-text-secondary)" }} tickLine={false} axisLine={false} width={56} />
                <Tooltip content={<DayTooltip title={metric.title} />} cursor={{ stroke: "var(--ky-border-strong)" }} />
                <Area
                  type="monotone"
                  dataKey="value"
                  stroke="var(--ky-brand-solid)"
                  strokeWidth={2}
                  fill="url(#ky-fb-insight)"
                  activeDot={{ r: 4, strokeWidth: 2, stroke: "var(--ky-bg-surface)" }}
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <table className="sr-only">
            <caption>{metric.title} per day</caption>
            <thead>
              <tr>
                <th scope="col">Day</th>
                <th scope="col">{metric.title}</th>
              </tr>
            </thead>
            <tbody>
              {metric.series.map((point) => (
                <tr key={point.date}>
                  <td>{formatDate(point.date)}</td>
                  <td>{point.value}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </ChartCard>
  );
}

const InsightsPage = () => {
  const accountId = useAuthStore((state) => state.accountId);
  const { insights, insightsLoading, insightsDays, fetchInsights } = useMetaPageStore((state) => state);
  const { activePage, activePageId } = useActiveFacebookPage();
  const [days, setDays] = useState<7 | 30 | 90>(insightsDays);
  const [selected, setSelected] = useState<string>("page_media_view");

  const load = useCallback(async () => {
    if (!accountId) return;
    try {
      await fetchInsights(String(accountId), days);
    } catch (error) {
      toast.error((error as ApiError)?.message || "Couldn't load the Page insights.");
    }
  }, [accountId, fetchInsights, days]);

  useEffect(() => {
    void load();
  }, [load, activePageId]);

  const page = insights?.page;
  const series = useMemo(() => insights?.series ?? [], [insights]);
  const chosen = series.find((metric) => metric.name === selected) ?? series[0];
  const hasSnapshot = Boolean(page && (page.fanCount != null || page.followersCount != null || page.ratingCount != null));
  const hasFigures = series.some((metric) => metric.series.length > 0);
  const range = insights?.range;

  return (
    <div className="w-full">
      <WhatsAppPageHeader
        eyebrow="Facebook"
        icon={ChartColumn}
        title="Insights"
        description={`How ${activePage?.name || "your Page"} is doing, as Facebook reports it.`}
        actions={
          <>
            <FacebookPageSwitcher />
            <PeriodPicker value={days} onChange={setDays} />
            <RefreshButton onClick={() => void load()} loading={insightsLoading} />
          </>
        }
      />

      <div className="space-y-4">
        {insights?.warning && <FacebookNotice>{insights.warning}</FacebookNotice>}

        {insightsLoading && !insights ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5" aria-hidden>
            {[0, 1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-[112px] rounded-2xl" />
            ))}
          </div>
        ) : !hasSnapshot && !hasFigures ? (
          <WhatsAppStateCard
            icon={BarChart3}
            title="Insights aren't available"
            description={
              insights?.warning
                ? "Facebook needs the Page insights permission to share these figures. Reconnect Facebook and keep it ticked."
                : "Facebook shares Page insights once the Page has at least 100 likes and some activity in this period."
            }
          />
        ) : (
          <div className={cn("space-y-4 transition-opacity", insightsLoading && "opacity-60")}>
            <div className="grid grid-cols-1 gap-4 [&>*]:min-w-0 sm:grid-cols-3">
              <SnapshotTile icon={Users} label="Followers now" value={formatNumber(page?.followersCount)} hint="People who follow the Page" />
              <SnapshotTile icon={Heart} label="Page likes" value={formatNumber(page?.fanCount)} hint="People who like the Page" />
              <SnapshotTile
                icon={Star}
                label="Rating"
                value={page?.overallStarRating != null ? `${page.overallStarRating} / 5` : "—"}
                hint={page?.ratingCount ? `${formatNumber(page.ratingCount)} reviews` : "No reviews yet"}
              />
            </div>

            {series.length > 0 && (
              <section aria-labelledby="fb-insight-figures" className="space-y-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2 id="fb-insight-figures" className="text-[15px] font-semibold text-[var(--ky-text)]">
                    Last {days} days
                  </h2>
                  {range && (
                    <p className={cn("text-xs", MUTED)}>
                      {formatDate(range.since)} to {formatDate(range.until)} · Facebook updates these figures about once a day
                    </p>
                  )}
                </div>
                <div role="radiogroup" aria-label="Figure to chart" className="grid grid-cols-1 gap-4 [&>*]:min-w-0 sm:grid-cols-2 xl:grid-cols-5">
                  {series.map((metric) => (
                    <MetricTile key={metric.name} metric={metric} days={days} selected={chosen?.name === metric.name} onSelect={() => setSelected(metric.name)} />
                  ))}
                </div>
                {chosen && <MetricChart metric={chosen} days={days} />}
              </section>
            )}

            {series.length === 0 && (insights?.metrics.length ?? 0) > 0 && (
              // An older backend: latest day only.
              <section aria-labelledby="fb-metrics" className={cn(WA_CARD, "p-5")}>
                <h2 id="fb-metrics" className="text-[15px] font-semibold text-[var(--ky-text)]">
                  Latest daily figures
                </h2>
                <dl className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  {insights!.metrics.map((metric) => (
                    <div key={metric.name} className="rounded-xl border border-[var(--ky-border)] bg-[var(--ky-bg-surface-sunken)] px-4 py-3">
                      <dt className={cn("text-xs", MUTED)}>{metric.title}</dt>
                      <dd className="mt-1 text-lg font-semibold tabular-nums text-[var(--ky-text)]">{formatNumber(metric.value)}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default InsightsPage;
