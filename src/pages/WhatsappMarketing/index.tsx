import {
  ArrowRight,
  Ban,
  CalendarClock,
  ChartNoAxesColumn,
  ChartSpline,
  CheckCheck,
  CircleDot,
  Clock,
  Download,
  Eye,
  FileText,
  Filter,
  Gauge,
  IndianRupee,
  LayoutDashboard,
  Megaphone,
  MessageCircle,
  Plus,
  Send,
  ShieldCheck,
  Trophy,
  TriangleAlert,
  UserMinus,
  UsersRound,
} from "lucide-react";
import { enqueueSnackbar } from "notistack";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { KyraButton, KyraTh } from "@/components/kyra";
import { FeatureGate } from "@/components/subscription/FeatureGate";
import { WHATSAPP_MARKETING_PATHS } from "@/constants/routes/whatsapp-marketing.path";
import { FEATURE } from "@/constants/subscription.constant";
import { cn } from "@/lib/utils";
import { KpiCard } from "@/pages/Dashboard/home/components/kpi-card";
import { PERMISSIONS, hasPermission } from "@/rbac";
import { useAuthStore } from "@/stores";
import { useAccountAccessStore } from "@/stores/account-access.store";

import { whatsappBroadcastService as api } from "./services/whatsapp-broadcast.service";
import type { TAudienceOptions, TBroadcastContext, TInsightRange, TWhatsAppInsights } from "./types";
import { CARD, Card, CampaignStatus, EmptyState, ErrorBanner, MUTED, MarketingPage, PageHeader, Pill, Skeleton, day, money, num, pct } from "./ui/wa-ui";
import { durationLabel, hourLabel } from "./ui/wa-report";

const RANGES = [
  { value: "7d", label: "7D" },
  { value: "30d", label: "30D" },
  { value: "90d", label: "90D" },
] as const;
const FUNNEL_COLORS = ["var(--ky-brand-solid)", "#3b82f6", "#10b981", "#8b5cf6"];
const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const TOOLTIP = {
  contentStyle: { background: "var(--ky-bg-surface-raised)", border: "1px solid var(--ky-border)", borderRadius: 8, fontSize: 12, color: "var(--ky-text)" },
  labelStyle: { color: "var(--ky-text)", fontWeight: 600 },
  cursor: { fill: "var(--ky-bg-surface-sunken)" },
};
const QUALITY: Record<string, { label: string; tone: "success" | "warning" | "danger" | "neutral" }> = {
  GREEN: { label: "High", tone: "success" },
  YELLOW: { label: "Medium", tone: "warning" },
  RED: { label: "Low", tone: "danger" },
};

/** WhatsApp marketing overview (Figma N7): how campaigns did in a period, with a PDF report. */
export default function WhatsappMarketingOverview() {
  const accountId = useAuthStore((s) => s.accountId) ?? "";
  const workspace = useAuthStore((s) => s.accountName) ?? "";
  const permissions = useAccountAccessStore((s) => s.permissions) ?? [];
  const canCreate = hasPermission(permissions, PERMISSIONS.WHATSAPP_MARKETING.CREATE);
  const [search, setSearch] = useSearchParams();
  const range = (RANGES.some((r) => r.value === search.get("range")) ? search.get("range") : "30d") as TInsightRange;
  const tz = useMemo(() => Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC", []);

  const [data, setData] = useState<TWhatsAppInsights | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [ctx, setCtx] = useState<TBroadcastContext | null>(null);
  const [audience, setAudience] = useState<TAudienceOptions | null>(null);
  const [exporting, setExporting] = useState(false);

  const load = useCallback(async () => {
    if (!accountId) return;
    setState("loading");
    try {
      const res = await api.insights(accountId, range, tz);
      setData(res.data.doc as TWhatsAppInsights);
      setState("ready");
    } catch {
      setState("error");
    }
  }, [accountId, range, tz]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!accountId) return;
    api.context(accountId).then((r) => setCtx(r.data.doc ?? null), () => setCtx(null));
    api.audienceOptions(accountId).then((r) => setAudience(r.data.doc ?? null), () => setAudience(null));
  }, [accountId]);

  const setRange = (next: TInsightRange) => {
    const params = new URLSearchParams(search);
    if (next === "30d") params.delete("range");
    else params.set("range", next);
    setSearch(params, { replace: true });
  };

  const exportPdf = async () => {
    if (!data) return;
    setExporting(true);
    try {
      const { downloadOverviewReport } = await import("./ui/wa-report");
      await downloadOverviewReport(data, workspace);
    } catch {
      enqueueSnackbar("Couldn't make the PDF. Try again.", { variant: "error" });
    } finally {
      setExporting(false);
    }
  };

  const k = data?.kpis;
  const loading = state === "loading" && !data;
  const nothing = !!data && !data.totals.queued;
  const compare = "vs previous period";
  const kpis = [
    { label: "Messages sent", value: num(k?.sent.value), icon: Send, tone: "text-[var(--ky-primary-text)]", change: k?.sent.change ?? null },
    { label: "Delivered", value: pct(k?.deliveredRate.value), icon: CheckCheck, tone: "text-emerald-500", change: k?.deliveredRate.change ?? null, unit: "pts" as const },
    { label: "Read rate", value: pct(k?.readRate.value), icon: Eye, tone: "text-sky-500", change: k?.readRate.change ?? null, unit: "pts" as const },
    { label: "Reply rate", value: pct(k?.replyRate.value), icon: MessageCircle, tone: "text-violet-500", change: k?.replyRate.change ?? null, unit: "pts" as const },
    { label: "Failed", value: pct(k?.failRate.value), icon: Ban, tone: "text-rose-500", change: k?.failRate.change ?? null, unit: "pts" as const, lowerIsBetter: true },
    { label: "Opted out", value: pct(k?.optOutRate.value), icon: UserMinus, tone: "text-amber-500", change: k?.optOutRate.change ?? null, unit: "pts" as const, lowerIsBetter: true },
  ];

  return (
    <FeatureGate feature={FEATURE.WHATSAPP_MESSAGING}>
      <MarketingPage>
        <div className="@container">
          <PageHeader
            eyebrow="WhatsApp marketing"
            title="Overview"
            icon={LayoutDashboard}
            description="How your WhatsApp campaigns are doing: delivery, reads, replies, failures and cost."
            actions={
              <>
                <RangeSwitch value={range} onChange={setRange} />
                <KyraButton variant="secondary" onClick={exportPdf} loading={exporting} loadingText="Making PDF…" disabled={!data}>
                  <Download aria-hidden /> Download PDF
                </KyraButton>
                {canCreate && (
                  <KyraButton asChild>
                    <Link to={WHATSAPP_MARKETING_PATHS.createCampaign(accountId)}>
                      <Plus aria-hidden /> New campaign
                    </Link>
                  </KyraButton>
                )}
              </>
            }
          />

          {state === "error" && (
            <div className="mt-4">
              <ErrorBanner text={data ? "Couldn't refresh. Showing the last numbers loaded." : "Couldn't load the overview."} onRetry={load} />
            </div>
          )}

          <AccountStrip ctx={ctx} audience={audience} accountId={accountId} />

          <section aria-label="Key numbers" aria-busy={state === "loading"} className={cn("mt-4 grid grid-cols-2 gap-3 @3xl:grid-cols-3 @6xl:grid-cols-6 @3xl:gap-4", state === "loading" && data && "opacity-60")}>
            {kpis.map((kpi) => (
              <KpiCard key={kpi.label} {...kpi} compareLabel={compare} caption={nothing ? "Nothing sent in this period" : undefined} loading={loading || (state === "error" && !data)} />
            ))}
          </section>

          {data && data.active.length > 0 && <ActiveCard data={data} accountId={accountId} />}

          <div className="mt-4 grid gap-4 @4xl:grid-cols-2">
            <FunnelCard data={data} loading={loading} />
            <TimingCard data={data} loading={loading} />
          </div>

          <DailyCard data={data} loading={loading} className="mt-4" />

          <div className="mt-4 grid gap-4 @4xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
            <HoursCard data={data} loading={loading} />
            <FailuresCard data={data} loading={loading} />
          </div>

          <TopCampaignsCard data={data} loading={loading} accountId={accountId} canCreate={canCreate} className="mt-4" />

          <div className="mt-4 grid gap-4 @4xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
            <TemplatesCard data={data} loading={loading} accountId={accountId} />
            <CostCard data={data} loading={loading} />
          </div>
        </div>
      </MarketingPage>
    </FeatureGate>
  );
}

/** 7D / 30D / 90D with a sliding highlight. */
function RangeSwitch({ value, onChange }: { value: TInsightRange; onChange: (v: TInsightRange) => void }) {
  const index = RANGES.findIndex((r) => r.value === value);
  return (
    <div role="radiogroup" aria-label="Period" className="relative grid h-10 grid-cols-3 rounded-[10px] border border-[var(--ky-border-strong)] bg-[var(--ky-bg-surface)] p-1">
      <span
        aria-hidden
        className="absolute inset-y-1 left-1 rounded-[7px] bg-[var(--ky-brand-solid)] shadow-sm transition-transform duration-300 ease-out motion-reduce:transition-none"
        style={{ width: "calc((100% - 0.5rem) / 3)", transform: `translateX(${index * 100}%)` }}
      />
      {RANGES.map((r) => (
        <button
          key={r.value}
          type="button"
          role="radio"
          aria-checked={r.value === value}
          onClick={() => onChange(r.value)}
          className={cn(
            "relative z-10 min-w-11 rounded-[7px] px-2.5 text-sm font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]",
            r.value === value ? "text-[var(--ky-brand-on-solid)]" : "text-[var(--ky-text-secondary)] hover:text-[var(--ky-text)]",
          )}
        >
          {r.label}
        </button>
      ))}
    </div>
  );
}

function AccountStrip({ ctx, audience, accountId }: { ctx: TBroadcastContext | null; audience: TAudienceOptions | null; accountId: string }) {
  const quality = QUALITY[ctx?.qualityRating ?? ""] ?? { label: ctx?.qualityRating ? ctx.qualityRating : "—", tone: "neutral" as const };
  const usedPct = ctx?.messagingLimit ? Math.min(100, Math.round(((ctx.usedInWindow ?? 0) / ctx.messagingLimit) * 100)) : 0;
  return (
    <section aria-label="WhatsApp number" className={cn(CARD, "mt-6 grid gap-4 p-4 sm:p-5 @3xl:grid-cols-4")}>
      <div className="min-w-0">
        <p className={cn("text-xs font-medium", MUTED)}>Sending from</p>
        {ctx ? (
          <>
            <p className="mt-1 truncate text-sm font-semibold text-[var(--ky-text)]">{ctx.verifiedName || "WhatsApp number"}</p>
            <p className={cn("truncate text-xs tabular-nums", MUTED)}>{ctx.displayPhoneNumber || "—"}</p>
          </>
        ) : (
          <Skeleton className="mt-1.5 h-9 w-40" />
        )}
      </div>
      <div className="min-w-0">
        <p className={cn("flex items-center gap-1.5 text-xs font-medium", MUTED)}>
          <ShieldCheck className="size-3.5" aria-hidden /> Quality rating
        </p>
        <div className="mt-1.5">{ctx ? <Pill tone={quality.tone}>{quality.label}</Pill> : <Skeleton className="h-6 w-20" />}</div>
        <p className={cn("mt-1 text-xs", MUTED)}>Meta lowers your limit if this drops.</p>
      </div>
      <div className="min-w-0">
        <p className={cn("flex items-center gap-1.5 text-xs font-medium", MUTED)}>
          <Gauge className="size-3.5" aria-hidden /> Messaging limit
        </p>
        {ctx ? (
          <>
            <p className="mt-1 text-sm font-semibold tabular-nums text-[var(--ky-text)]">
              {num(ctx.remainingQuota)} left <span className={cn("text-xs font-normal", MUTED)}>of {ctx.messagingLimitLabel || num(ctx.messagingLimit)}</span>
            </p>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[var(--ky-bg-surface-sunken)]" role="meter" aria-label="Used in the last 24 hours" aria-valuenow={usedPct} aria-valuemin={0} aria-valuemax={100}>
              <div className="h-full rounded-full bg-[var(--ky-brand-solid)] transition-[width] duration-500" style={{ width: `${usedPct}%` }} />
            </div>
          </>
        ) : (
          <Skeleton className="mt-1.5 h-9 w-40" />
        )}
      </div>
      <div className="min-w-0">
        <p className={cn("flex items-center gap-1.5 text-xs font-medium", MUTED)}>
          <UsersRound className="size-3.5" aria-hidden /> Reachable contacts
        </p>
        {audience ? (
          <>
            <p className="mt-1 text-sm font-semibold tabular-nums text-[var(--ky-text)]">{num(Math.max(0, audience.withPhone - audience.optedOut))}</p>
            <p className={cn("text-xs", MUTED)}>
              {num(audience.withPhone)} with a number · {num(audience.optedOut)} opted out ·{" "}
              <Link to={WHATSAPP_MARKETING_PATHS.campaigns(accountId)} className="font-medium text-[var(--ky-primary-text)] hover:underline">
                Campaigns
              </Link>
            </p>
          </>
        ) : (
          <Skeleton className="mt-1.5 h-9 w-40" />
        )}
      </div>
    </section>
  );
}

function ActiveCard({ data, accountId }: { data: TWhatsAppInsights; accountId: string }) {
  return (
    <Card title="Sending and scheduled" icon={CalendarClock} className="mt-4">
      <ul className="divide-y divide-[var(--ky-border)]">
        {data.active.map((c) => {
          const progress = c.total ? Math.round((c.done / c.total) * 100) : 0;
          return (
            <li key={c.id} className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:gap-4">
              <div className="min-w-0 flex-1">
                <Link to={WHATSAPP_MARKETING_PATHS.campaign(accountId, c.id)} className="truncate text-sm font-medium text-[var(--ky-text)] hover:underline">
                  {c.name}
                </Link>
                <p className={cn("text-xs", MUTED)}>{c.status === "SCHEDULED" && c.scheduledAt ? `Sends ${day(c.scheduledAt)}, ${new Date(c.scheduledAt).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })}` : `${num(c.done)} of ${num(c.total)} sent`}</p>
              </div>
              {c.status !== "SCHEDULED" && (
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--ky-bg-surface-sunken)] sm:w-48" role="progressbar" aria-label={`${c.name} progress`} aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}>
                  <div className="h-full rounded-full bg-[var(--ky-brand-solid)] transition-[width] duration-500" style={{ width: `${progress}%` }} />
                </div>
              )}
              <CampaignStatus status={c.status} />
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

function FunnelCard({ data, loading }: { data: TWhatsAppInsights | null; loading: boolean }) {
  const f = data?.funnel;
  const steps = f
    ? [
        { key: "sent", label: "Sent", value: f.sent },
        { key: "delivered", label: "Delivered", value: f.delivered },
        { key: "read", label: "Read", value: f.read },
        { key: "replied", label: "Replied", value: f.replied },
      ]
    : [];
  const top = steps[0]?.value ?? 0;
  return (
    <Card title="Sent → delivered → read → replied" icon={Filter}>
      {loading ? (
        <Skeleton className="h-48" />
      ) : !top ? (
        <EmptyState icon={Filter} title="Nothing sent in this period" text="The funnel shows here once a campaign goes out." className="py-8" />
      ) : (
        <>
          <p className="text-2xl font-semibold tabular-nums text-[var(--ky-text)]">{num(top)}</p>
          <p className={cn("text-xs", MUTED)}>messages sent</p>
          <ol className="mt-4 space-y-2.5" aria-label="Funnel">
            {steps.map((s, i) => {
              const width = top ? (s.value / top) * 100 : 0;
              const ofPrev = i > 0 && steps[i - 1].value ? Math.round((s.value / steps[i - 1].value) * 100) : null;
              return (
                <li key={s.key} className="grid grid-cols-[5.5rem_1fr_auto] items-center gap-3 text-sm">
                  <span className={MUTED}>{s.label}</span>
                  <span className="flex justify-center">
                    <span className="block h-6 rounded-md transition-[width] duration-500" style={{ width: `${Math.max(width, 3)}%`, background: FUNNEL_COLORS[i] }} aria-hidden />
                  </span>
                  <span className="w-28 text-right tabular-nums text-[var(--ky-text)]">
                    {num(s.value)}
                    {ofPrev !== null && <span className={cn("ml-1.5 text-xs", MUTED)}>{ofPrev}%</span>}
                  </span>
                </li>
              );
            })}
          </ol>
          <p className={cn("mt-3 text-xs", MUTED)}>The small number is the share of the step above.</p>
        </>
      )}
    </Card>
  );
}

function TimingCard({ data, loading }: { data: TWhatsAppInsights | null; loading: boolean }) {
  const t = data?.timing;
  const e = data?.engagement;
  const rows = [
    { label: "Average time to read", value: durationLabel(t?.avgReadMinutes), icon: Eye },
    { label: "Read within an hour", value: pct(t?.readWithinHourRate), icon: Clock },
    { label: "Average time to reply", value: durationLabel(t?.avgReplyMinutes), icon: MessageCircle },
    { label: "Most reads around", value: e?.bestHour == null ? "—" : hourLabel(e.bestHour), icon: CalendarClock },
    { label: "Best day", value: e?.bestWeekday ? WEEKDAYS[e.bestWeekday - 1] : "—", icon: CalendarClock },
    { label: "Campaigns sent", value: num(data?.totals.campaigns), icon: Megaphone },
  ];
  return (
    <Card title="How fast people respond" icon={Clock}>
      {loading ? (
        <Skeleton className="h-48" />
      ) : (
        <>
          <dl className="grid grid-cols-2 gap-3">
            {rows.map((r) => (
              <div key={r.label} className="rounded-xl bg-[var(--ky-bg-surface-sunken)] px-3 py-2.5">
                <dt className={cn("flex items-center gap-1.5 text-xs", MUTED)}>
                  <r.icon className="size-3.5" aria-hidden /> {r.label}
                </dt>
                <dd className="mt-1 text-base font-semibold tabular-nums text-[var(--ky-text)]">{r.value}</dd>
              </div>
            ))}
          </dl>
          {e?.bestHour != null && <p className={cn("mt-3 text-xs", MUTED)}>Tip: schedule your next campaign a little before {hourLabel(e.bestHour)} to land when people are reading.</p>}
        </>
      )}
    </Card>
  );
}

function DailyCard({ data, loading, className }: { data: TWhatsAppInsights | null; loading: boolean; className?: string }) {
  const points = (data?.daily ?? []).map((p) => ({ ...p, label: new Date(`${p.day}T12:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short" }) }));
  const any = points.some((p) => p.sent || p.failed);
  return (
    <Card title="Sent, delivered, read and replied per day" icon={ChartSpline} className={className}>
      {loading ? (
        <Skeleton className="h-56" />
      ) : !any ? (
        <EmptyState icon={ChartNoAxesColumn} title="No activity in this period" className="py-8" />
      ) : (
        <>
          <div className="h-60" aria-hidden>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={points} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <defs>
                  <linearGradient id="wa-sent" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--ky-brand-solid)" stopOpacity={0.25} />
                    <stop offset="100%" stopColor="var(--ky-brand-solid)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke="var(--ky-border)" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: "var(--ky-text-secondary)" }} tickLine={false} axisLine={false} minTickGap={24} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "var(--ky-text-secondary)" }} tickLine={false} axisLine={false} width={44} />
                <Tooltip {...TOOLTIP} cursor={{ stroke: "var(--ky-border-strong)" }} />
                <Area type="monotone" dataKey="sent" name="Sent" stroke="var(--ky-brand-solid)" strokeWidth={2} fill="url(#wa-sent)" />
                <Area type="monotone" dataKey="delivered" name="Delivered" stroke="#3b82f6" strokeWidth={2} fill="none" />
                <Area type="monotone" dataKey="read" name="Read" stroke="#10b981" strokeWidth={2} fill="none" />
                <Area type="monotone" dataKey="replied" name="Replied" stroke="#8b5cf6" strokeWidth={2} strokeDasharray="4 3" fill="none" />
                <Area type="monotone" dataKey="failed" name="Failed" stroke="#f43f5e" strokeWidth={1.5} strokeDasharray="2 3" fill="none" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <ul className={cn("mt-3 flex flex-wrap gap-4 text-xs", MUTED)}>
            {[
              ["Sent", data?.totals.sent, "bg-[var(--ky-brand-solid)]"],
              ["Delivered", data?.totals.delivered, "bg-blue-500"],
              ["Read", data?.totals.read, "bg-emerald-500"],
              ["Replied", data?.totals.replied, "bg-violet-500"],
              ["Failed", data?.totals.failed, "bg-rose-500"],
            ].map(([label, value, dot]) => (
              <li key={String(label)} className="flex items-center gap-1.5">
                <span className={cn("size-2 rounded-full", String(dot))} aria-hidden /> {String(label)} {num(value as number)}
              </li>
            ))}
          </ul>
        </>
      )}
    </Card>
  );
}

function HoursCard({ data, loading }: { data: TWhatsAppInsights | null; loading: boolean }) {
  const [view, setView] = useState<"hour" | "day">("hour");
  const e = data?.engagement;
  const points =
    view === "hour"
      ? (e?.readsByHour ?? []).map((reads, hour) => ({ label: hourLabel(hour), reads, replies: e?.repliesByHour[hour] ?? 0 }))
      : (e?.readsByWeekday ?? []).map((reads, i) => ({ label: WEEKDAYS[i], reads, replies: 0 }));
  const any = points.some((p) => p.reads || p.replies);
  return (
    <Card
      title="When people read"
      icon={ChartNoAxesColumn}
      action={
        <div role="radiogroup" aria-label="Group by" className="flex rounded-lg bg-[var(--ky-bg-surface-sunken)] p-0.5 text-xs">
          {(["hour", "day"] as const).map((v) => (
            <button key={v} type="button" role="radio" aria-checked={view === v} onClick={() => setView(v)} className={cn("rounded-md px-2.5 py-1 font-medium transition-colors", view === v ? "bg-[var(--ky-bg-surface)] text-[var(--ky-text)] shadow-sm" : MUTED)}>
              {v === "hour" ? "By hour" : "By day"}
            </button>
          ))}
        </div>
      }
    >
      {loading ? (
        <Skeleton className="h-52" />
      ) : !any ? (
        <EmptyState icon={Eye} title="No reads in this period" text="Read receipts show when people open your messages." className="py-8" />
      ) : (
        <>
          <div className="h-52" aria-hidden>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={points} margin={{ top: 8, right: 4, left: -8, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke="var(--ky-border)" />
                <XAxis dataKey="label" tick={{ fontSize: 10, fill: "var(--ky-text-secondary)" }} tickLine={false} axisLine={false} interval={view === "hour" ? 2 : 0} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "var(--ky-text-secondary)" }} tickLine={false} axisLine={false} width={40} />
                <Tooltip {...TOOLTIP} />
                <Bar dataKey="reads" name="Reads" fill="#10b981" radius={[3, 3, 0, 0]} />
                {view === "hour" && <Bar dataKey="replies" name="Replies" fill="#8b5cf6" radius={[3, 3, 0, 0]} />}
              </BarChart>
            </ResponsiveContainer>
          </div>
          <p className={cn("mt-2 text-xs", MUTED)}>Times in {data?.range.timeZone}.</p>
        </>
      )}
    </Card>
  );
}

function FailuresCard({ data, loading }: { data: TWhatsAppInsights | null; loading: boolean }) {
  const rows = data?.failureReasons ?? [];
  const total = rows.reduce((s, r) => s + r.count, 0);
  return (
    <Card title="Why messages failed" icon={TriangleAlert}>
      {loading ? (
        <Skeleton className="h-52" />
      ) : !rows.length ? (
        <EmptyState icon={CheckCheck} title="No failed messages" text="Every message in this period reached WhatsApp." className="py-8" />
      ) : (
        <ul className="space-y-3">
          {rows.map((r) => (
            <li key={r.group}>
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="font-medium text-[var(--ky-text)]">{r.label}</span>
                <span className="tabular-nums text-[var(--ky-text)]">
                  {num(r.count)} <span className={cn("text-xs", MUTED)}>{pct(total ? (r.count / total) * 100 : 0)}</span>
                </span>
              </div>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[var(--ky-bg-surface-sunken)]">
                <div className="h-full rounded-full bg-rose-500 transition-[width] duration-500" style={{ width: `${total ? (r.count / total) * 100 : 0}%` }} />
              </div>
              <p className={cn("mt-1 text-xs", MUTED)}>
                <span className={r.retryable ? "text-[var(--ky-info-text,#2563EB)]" : undefined}>{r.retryable ? "Can retry" : "Won't retry"}</span> · {r.hint}
              </p>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function TopCampaignsCard({ data, loading, accountId, canCreate, className }: { data: TWhatsAppInsights | null; loading: boolean; accountId: string; canCreate: boolean; className?: string }) {
  return (
    <Card
      title="Campaigns in this period"
      icon={Trophy}
      className={className}
      bodyClassName="px-0 sm:px-0 pb-2 sm:pb-2"
      action={
        <Link to={WHATSAPP_MARKETING_PATHS.campaigns(accountId)} className="inline-flex items-center gap-1 text-sm font-medium text-[var(--ky-primary-text)] hover:underline">
          All campaigns <ArrowRight className="size-4" aria-hidden />
        </Link>
      }
    >
      {loading ? (
        <div className="space-y-2 px-4 sm:px-5">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-10" />
          ))}
        </div>
      ) : !data?.topCampaigns.length ? (
        <div className="px-4 sm:px-5">
          <EmptyState
            icon={Send}
            title="No campaigns sent in this period"
            text="Campaigns show here with their delivery, reads and replies."
            action={
              canCreate && (
                <KyraButton asChild size="sm">
                  <Link to={WHATSAPP_MARKETING_PATHS.createCampaign(accountId)}>
                    <Plus aria-hidden /> Create a campaign
                  </Link>
                </KyraButton>
              )
            }
          />
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead>
              <tr className={cn("border-b border-[var(--ky-border)] text-left text-xs font-medium", MUTED)}>
                <KyraTh icon={Megaphone} className="px-4 py-2.5 font-medium sm:px-5">Campaign</KyraTh>
                <KyraTh icon={Send} className="px-3 py-2.5 text-right font-medium">Sent</KyraTh>
                <KyraTh icon={CheckCheck} className="px-3 py-2.5 text-right font-medium">Delivered</KyraTh>
                <KyraTh icon={Eye} className="px-3 py-2.5 text-right font-medium">Read</KyraTh>
                <KyraTh icon={MessageCircle} className="px-3 py-2.5 text-right font-medium">Replied</KyraTh>
                <KyraTh icon={Ban} className="px-3 py-2.5 text-right font-medium">Failed</KyraTh>
                <KyraTh icon={CircleDot} className="px-4 py-2.5 font-medium sm:px-5">Status</KyraTh>
              </tr>
            </thead>
            <tbody>
              {data.topCampaigns.map((c) => (
                <tr key={c.id} className="border-b border-[var(--ky-border)] last:border-0 hover:bg-[var(--ky-bg-surface-sunken)]">
                  <td className="px-4 py-3 sm:px-5">
                    <Link to={WHATSAPP_MARKETING_PATHS.campaign(accountId, c.id)} className="font-medium text-[var(--ky-text)] hover:text-[var(--ky-primary-text)] hover:underline">
                      {c.name}
                    </Link>
                    <p className={cn("text-xs", MUTED)}>
                      {(c.templateName || "").replace(/_/g, " ")} · {day(c.sentAt)}
                    </p>
                  </td>
                  <td className="px-3 py-3 text-right tabular-nums">{num(c.sent)}</td>
                  <td className="px-3 py-3 text-right tabular-nums">{pct(c.deliveredRate)}</td>
                  <td className="px-3 py-3 text-right tabular-nums">
                    {num(c.read)} <span className={cn("text-xs", MUTED)}>{pct(c.readRate)}</span>
                  </td>
                  <td className="px-3 py-3 text-right tabular-nums">
                    {num(c.replied)} <span className={cn("text-xs", MUTED)}>{pct(c.replyRate)}</span>
                  </td>
                  <td className={cn("px-3 py-3 text-right tabular-nums", c.failed ? "text-rose-600 dark:text-rose-400" : undefined)}>{num(c.failed)}</td>
                  <td className="px-4 py-3 sm:px-5">
                    <CampaignStatus status={c.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

function TemplatesCard({ data, loading, accountId }: { data: TWhatsAppInsights | null; loading: boolean; accountId: string }) {
  const rows = data?.templates ?? [];
  const top = Math.max(1, ...rows.map((r) => r.readRate));
  return (
    <Card
      title="Templates that work"
      icon={FileText}
      action={
        <Link to={WHATSAPP_MARKETING_PATHS.templates(accountId)} className="inline-flex items-center gap-1 text-sm font-medium text-[var(--ky-primary-text)] hover:underline">
          Templates <ArrowRight className="size-4" aria-hidden />
        </Link>
      }
    >
      {loading ? (
        <Skeleton className="h-40" />
      ) : !rows.length ? (
        <EmptyState icon={FileText} title="No templates used in this period" className="py-8" />
      ) : (
        <ul className="space-y-3">
          {rows.map((t) => (
            <li key={t.name} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 text-sm">
              <span className="truncate font-medium text-[var(--ky-text)]">{t.name.replace(/_/g, " ")}</span>
              <span className={cn("text-xs tabular-nums", MUTED)}>
                {num(t.sent)} sent · {num(t.campaigns)} campaign{t.campaigns === 1 ? "" : "s"}
              </span>
              <div className="h-1.5 overflow-hidden rounded-full bg-[var(--ky-bg-surface-sunken)]">
                <div className="h-full rounded-full bg-emerald-500 transition-[width] duration-500" style={{ width: `${(t.readRate / top) * 100}%` }} />
              </div>
              <span className="text-xs tabular-nums text-[var(--ky-text)]">
                {pct(t.readRate)} read · {pct(t.replyRate)} replied
              </span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function CostCard({ data, loading }: { data: TWhatsAppInsights | null; loading: boolean }) {
  const c = data?.cost;
  return (
    <Card title="Estimated cost" icon={IndianRupee}>
      {loading || !c ? (
        <Skeleton className="h-40" />
      ) : (
        <div className="space-y-3">
          <p className="text-2xl font-semibold tabular-nums text-[var(--ky-text)]">{money(c.total, c.currency)}</p>
          <p className={cn("text-sm", MUTED)}>
            {num(c.delivered)} delivered marketing messages × {money(c.rate, c.currency)}
          </p>
          <dl className="space-y-2 border-t border-[var(--ky-border)] pt-3 text-sm">
            <div className="flex justify-between gap-3">
              <dt className={MUTED}>Per reply</dt>
              <dd className="tabular-nums text-[var(--ky-text)]">{data?.totals.replied ? money(c.total / data.totals.replied, c.currency) : "—"}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className={MUTED}>Per read</dt>
              <dd className="tabular-nums text-[var(--ky-text)]">{data?.totals.read ? money(c.total / data.totals.read, c.currency) : "—"}</dd>
            </div>
          </dl>
          <p className={cn("text-xs", MUTED)}>An estimate: Meta bills each delivered marketing message and prices vary by country. Check Meta Business billing for the exact amount.</p>
        </div>
      )}
    </Card>
  );
}
