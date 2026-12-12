import { ArrowRight, ChartNoAxesColumn, Download, ChartSpline, CircleCheck, CircleDot, Filter, Gauge, LayoutDashboard, MailOpen, MailWarning, MailX, Megaphone, MousePointerClick, Plus, Send, ShieldAlert, Trophy, UserMinus, UsersRound } from "lucide-react";
import { enqueueSnackbar } from "notistack";
import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Area, AreaChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { KyraButton, KyraTh } from "@/components/kyra";
import { FeatureGate } from "@/components/subscription/FeatureGate";
import { FEATURE } from "@/constants/subscription.constant";
import { useSubscription } from "@/hooks/useSubscription";
import { cn } from "@/lib/utils";
import { KpiCard } from "@/pages/Dashboard/home/components/kpi-card";
import { PERMISSIONS, hasPermission } from "@/rbac";
import { useAuthStore } from "@/stores";
import { useAccountAccessStore } from "@/stores/account-access.store";

import { emailPlusApi, type TEmailOverview, type TOverviewRange } from "./services/email-plus.api";
import { emailPaths } from "./email-paths";
import { downloadEmailOverviewReport } from "./ui/email-report";
import { CARD, Card, CampaignStatus, EmailPage, EmptyState, ErrorBanner, MUTED, PageHeader, RangeToggle, Skeleton, day, num, pct } from "./ui/email-ui";

const RANGES = [
  { value: "7d", label: "7D" },
  { value: "30d", label: "30D" },
  { value: "90d", label: "90D" },
] as const;
const FUNNEL_COLORS = ["var(--ky-brand-solid)", "#3b82f6", "#10b981", "#f59e0b"];

/** Figma N8 "Email Overview" (desktop / tablet / phone). */
export default function EmailOverviewPage() {
  const accountId = useAuthStore((s) => s.accountId) ?? "";
  const permissions = useAccountAccessStore((s) => s.permissions) ?? [];
  const canCreate = hasPermission(permissions, PERMISSIONS.EMAIL_MARKETING.CREATE);
  const [search, setSearch] = useSearchParams();
  const range = (RANGES.some((r) => r.value === search.get("range")) ? search.get("range") : "30d") as TOverviewRange;
  const [data, setData] = useState<TEmailOverview | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [exporting, setExporting] = useState(false);
  const workspace = useAuthStore((s) => s.accountName) ?? "";
  const exportPdf = async () => {
    if (!data) return;
    setExporting(true);
    try {
      await downloadEmailOverviewReport(data, workspace);
    } catch {
      enqueueSnackbar("Couldn't create the PDF. Try again.", { variant: "error" });
    } finally {
      setExporting(false);
    }
  };
  const paths = emailPaths(accountId);

  const load = useCallback(async () => {
    if (!accountId) return;
    setState("loading");
    try {
      const res = await emailPlusApi.overview(accountId, range);
      setData(res.data.doc);
      setState("ready");
    } catch {
      setState("error");
    }
  }, [accountId, range]);

  useEffect(() => {
    void load();
  }, [load]);

  const setRange = (next: TOverviewRange) => {
    const params = new URLSearchParams(search);
    if (next === "30d") params.delete("range");
    else params.set("range", next);
    setSearch(params, { replace: true });
  };

  const k = data?.kpis;
  const loading = state === "loading" && !data;
  const compare = "vs previous period";
  const kpis = [
    { label: "Sent", value: num(k?.sent.value), icon: Send, tone: "text-[var(--ky-primary-text)]", change: k?.sent.change ?? null },
    { label: "Delivered", value: pct(k?.deliveredRate.value), icon: CircleCheck, tone: "text-emerald-500", change: k?.deliveredRate.change ?? null, unit: "pts" as const },
    { label: "Open rate", value: pct(k?.openRate.value), icon: MailOpen, tone: "text-violet-500", change: k?.openRate.change ?? null, unit: "pts" as const },
    { label: "Click rate", value: pct(k?.clickRate.value), icon: MousePointerClick, tone: "text-sky-500", change: k?.clickRate.change ?? null, unit: "pts" as const },
    { label: "Bounce rate", value: pct(k?.bounceRate.value), icon: MailX, tone: "text-rose-500", change: k?.bounceRate.change ?? null, unit: "pts" as const, lowerIsBetter: true },
    { label: "Unsubscribes", value: pct(k?.unsubscribeRate.value), icon: UserMinus, tone: "text-amber-500", change: k?.unsubscribeRate.change ?? null, unit: "pts" as const, lowerIsBetter: true },
    { label: "Spam complaints", value: pct(k?.complaintRate.value), icon: ShieldAlert, tone: "text-orange-500", change: k?.complaintRate.change ?? null, unit: "pts" as const, lowerIsBetter: true },
  ];

  return (
    <FeatureGate feature={FEATURE.EMAIL_MARKETING}>
      <EmailPage>
        <div className="@container">
          <PageHeader
            title="Email overview"
            icon={LayoutDashboard}
            description="Email usage, deliverability and how your campaigns are doing."
            actions={
              <>
                <RangeToggle label="Period" value={range} options={RANGES} onChange={setRange} />
                {data && (
                  <KyraButton variant="secondary" onClick={() => void exportPdf()} loading={exporting} loadingText="Preparing…">
                    <Download aria-hidden /> Download PDF
                  </KyraButton>
                )}
                {canCreate && (
                  <KyraButton asChild>
                    <Link to={paths.createCampaign}>
                      <Plus aria-hidden /> New campaign
                    </Link>
                  </KyraButton>
                )}
              </>
            }
          />

          <UsageBar className="mt-6" />

          {state === "error" && (
            <div className="mt-4">
              <ErrorBanner text={data ? "Couldn't refresh. Showing the last numbers loaded." : "Couldn't load the email overview."} onRetry={load} />
            </div>
          )}

          <section aria-label="Key numbers" aria-busy={state === "loading"} className={cn("mt-4 grid grid-cols-2 gap-3 @3xl:grid-cols-4 @3xl:gap-4", state === "loading" && data && "opacity-60")}>
            {kpis.map((kpi) => (
              <KpiCard key={kpi.label} {...kpi} compareLabel={compare} caption={k && !data?.totals.sent ? "Nothing sent in this period" : undefined} loading={loading || (state === "error" && !data)} />
            ))}
            <Link
              to={paths.groups}
              className={cn(CARD, "flex min-w-0 flex-col justify-between gap-2 p-4 outline-none transition-colors hover:border-[var(--ky-border-strong)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)] sm:p-5")}
            >
              <span className="flex items-center justify-between gap-2">
                <span className={cn("text-[13px] font-medium", MUTED)}>Groups</span>
                <span className="grid size-8 place-items-center rounded-lg bg-[var(--ky-bg-surface-sunken)]">
                  <UsersRound className="size-4 text-teal-500" aria-hidden />
                </span>
              </span>
              <span className="text-sm text-[var(--ky-text)]">Build lists from sheets, Google Sheets or contacts</span>
              <span className="inline-flex items-center gap-1 text-sm font-medium text-[var(--ky-primary-text)]">
                Open groups <ArrowRight className="size-4" aria-hidden />
              </span>
            </Link>
          </section>

          <div className="mt-4 grid gap-4 @4xl:grid-cols-2">
            <FunnelCard data={data} loading={loading} />
            <GaugeCard data={data} loading={loading} />
          </div>

          <OpensOverTime data={data} loading={loading} className="mt-4" />

          <Card
            title="Top campaigns"
            icon={Trophy}
            className="mt-4"
            bodyClassName="px-0 sm:px-0 pb-2 sm:pb-2"
            action={
              <Link to={paths.campaigns} className="inline-flex items-center gap-1 text-sm font-medium text-[var(--ky-primary-text)] hover:underline">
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
            ) : !data?.top.length ? (
              <div className="px-4 sm:px-5">
                <EmptyState
                  icon={Send}
                  title="No campaigns sent yet"
                  text="Your best campaigns show up here once they go out."
                  action={
                    canCreate && (
                      <KyraButton asChild size="sm">
                        <Link to={paths.createCampaign}>
                          <Plus aria-hidden /> Create a campaign
                        </Link>
                      </KyraButton>
                    )
                  }
                />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[560px] text-sm">
                  <thead>
                    <tr className={cn("border-b border-[var(--ky-border)] text-left text-xs font-medium", MUTED)}>
                      <KyraTh icon={Megaphone} className="px-4 py-2.5 font-medium sm:px-5">Campaign</KyraTh>
                      <KyraTh icon={UsersRound} className="px-3 py-2.5 text-right font-medium">Audience</KyraTh>
                      <KyraTh icon={MailOpen} className="px-3 py-2.5 text-right font-medium">Opens</KyraTh>
                      <KyraTh icon={MousePointerClick} className="px-3 py-2.5 text-right font-medium">Clicks</KyraTh>
                      <KyraTh icon={CircleDot} className="px-4 py-2.5 font-medium sm:px-5">Status</KyraTh>
                    </tr>
                  </thead>
                  <tbody>
                    {data.top.map((c) => (
                      <tr key={c.id} className="border-b border-[var(--ky-border)] last:border-0 hover:bg-[var(--ky-bg-surface-sunken)]">
                        <td className="px-4 py-3 sm:px-5">
                          <Link to={paths.campaign(c.id)} className="font-medium text-[var(--ky-text)] hover:text-[var(--ky-primary-text)] hover:underline">
                            {c.name}
                          </Link>
                          <p className={cn("text-xs", MUTED)}>{day(c.sentAt)}</p>
                        </td>
                        <td className="px-3 py-3 text-right tabular-nums">{num(c.audience)}</td>
                        <td className="px-3 py-3 text-right tabular-nums">
                          {num(c.opens)} <span className={cn("text-xs", MUTED)}>{pct(c.openRate)}</span>
                        </td>
                        <td className="px-3 py-3 text-right tabular-nums">
                          {num(c.clicks)} <span className={cn("text-xs", MUTED)}>{pct(c.clickRate)}</span>
                        </td>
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
        </div>
      </EmailPage>
    </FeatureGate>
  );
}

/** "Email usage · 8,240 / 10,000" for the billing period. */
function UsageBar({ className }: { className?: string }) {
  const { limits, usage, loading } = useSubscription();
  const used = Number(usage?.emails ?? 0);
  const limit = Number(limits?.emailsPerMonth ?? NaN);
  if (loading || Number.isNaN(limit)) return <Skeleton className={cn("h-[68px] rounded-2xl", className)} />;
  const unlimited = limit < 0;
  const share = unlimited || limit === 0 ? 0 : Math.min(100, (used / limit) * 100);
  return (
    <div className={cn(CARD, "p-4 sm:px-5", className)}>
      <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
        <p className="font-medium text-[var(--ky-text)]">
          Email usage · <span className="tabular-nums">{num(used)}</span>
          <span className={MUTED}> / {unlimited ? "Unlimited" : num(limit)} this billing period</span>
        </p>
        {!unlimited && share >= 80 && (
          <Link to="/dashboard/settings/subscription" className="text-sm font-medium text-[var(--ky-primary-text)] hover:underline">
            {share >= 100 ? "Limit reached · Upgrade" : "Running low · Upgrade"}
          </Link>
        )}
      </div>
      <div
        className="mt-2.5 h-2 overflow-hidden rounded-full bg-[var(--ky-bg-surface-sunken)]"
        role="progressbar"
        aria-label="Email usage"
        aria-valuemin={0}
        aria-valuemax={unlimited ? undefined : limit}
        aria-valuenow={used}
      >
        <div className={cn("h-full rounded-full", share >= 100 ? "bg-[var(--ky-danger)]" : share >= 80 ? "bg-[var(--ky-warning)]" : "bg-[var(--ky-brand-solid)]")} style={{ width: `${unlimited ? 4 : share}%` }} />
      </div>
    </div>
  );
}

function FunnelCard({ data, loading }: { data: TEmailOverview | null; loading: boolean }) {
  const steps = data?.funnel ?? [];
  const top = steps[0]?.value ?? 0;
  return (
    <Card title="Delivery funnel" icon={Filter}>
      {loading ? (
        <Skeleton className="h-48" />
      ) : !top ? (
        <EmptyState icon={Filter} title="Nothing sent in this period" text="Sent → delivered → opened → clicked shows here." className="py-8" />
      ) : (
        <>
          <p className="text-2xl font-semibold tabular-nums text-[var(--ky-text)]">{num(top)}</p>
          <p className={cn("text-xs", MUTED)}>emails sent</p>
          <ol className="mt-4 space-y-2.5" aria-label="Funnel">
            {steps.map((s, i) => {
              const width = top ? (s.value / top) * 100 : 0;
              const drop = i > 0 && steps[i - 1].value ? Math.round(((s.value - steps[i - 1].value) / steps[i - 1].value) * 100) : null;
              return (
                <li key={s.key} className="grid grid-cols-[5.5rem_1fr_auto] items-center gap-3 text-sm">
                  <span className={MUTED}>{s.label}</span>
                  <span className="flex justify-center">
                    <span className="block h-6 rounded-md transition-[width]" style={{ width: `${Math.max(width, 3)}%`, background: FUNNEL_COLORS[i] }} aria-hidden />
                  </span>
                  <span className="w-24 text-right tabular-nums text-[var(--ky-text)]">
                    {num(s.value)}
                    {drop !== null && <span className={cn("ml-1.5 text-xs", MUTED)}>{drop}%</span>}
                  </span>
                </li>
              );
            })}
          </ol>
        </>
      )}
    </Card>
  );
}

function GaugeCard({ data, loading }: { data: TEmailOverview | null; loading: boolean }) {
  const accountId = useAuthStore((s) => s.accountId) ?? "";
  const d = data?.deliverability;
  const score = d?.score ?? null;
  const tone = score == null ? "var(--ky-border-strong)" : score >= 90 ? "#10b981" : score >= 75 ? "#f59e0b" : "var(--ky-danger)";
  const verdict = score == null ? "No sends to score yet" : score >= 90 ? "Healthy" : score >= 75 ? "Needs attention" : "At risk";
  return (
    <Card title="Deliverability" icon={Gauge}>
      {loading ? (
        <Skeleton className="h-48" />
      ) : (
        <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-center">
          <div className="relative size-40 shrink-0">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={[{ v: score ?? 0 }, { v: 100 - (score ?? 0) }]} dataKey="v" innerRadius="72%" outerRadius="100%" startAngle={90} endAngle={-270} stroke="none" isAnimationActive={false}>
                  <Cell fill={tone} />
                  <Cell fill="var(--ky-bg-surface-sunken)" />
                </Pie>
              </PieChart>
            </ResponsiveContainer>
            <div className="absolute inset-0 grid place-items-center text-center">
              <div>
                <p className="text-2xl font-semibold tabular-nums text-[var(--ky-text)]">{score ?? "—"}</p>
                <p className={cn("text-xs", MUTED)}>of 100</p>
              </div>
            </div>
          </div>
          <div className="w-full min-w-0 space-y-3 text-sm">
            <p className="font-medium text-[var(--ky-text)]" style={{ color: score == null ? undefined : tone }}>
              {verdict}
            </p>
            <dl className="space-y-2">
              <Row label="Delivered" value={pct(d?.deliveredRate)} />
              <Row label="Bounced" value={pct(d?.bounceRate)} hint="keep under 2%" warn={(d?.bounceRate ?? 0) > 2} />
              <Row label="Spam complaints" value={pct(d?.complaintRate)} hint="keep under 0.1%" warn={(d?.complaintRate ?? 0) > 0.1} />
            </dl>
            <Link to={emailPaths(accountId).deliverability} className="inline-flex items-center gap-1 text-sm font-medium text-[var(--ky-primary-text)] hover:underline">
              <MailWarning className="size-4" aria-hidden /> Check your domain setup
            </Link>
          </div>
        </div>
      )}
    </Card>
  );
}

function Row({ label, value, hint, warn }: { label: string; value: string; hint?: string; warn?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-[var(--ky-border)] pb-2 last:border-0">
      <dt className={MUTED}>{label}</dt>
      <dd className={cn("tabular-nums", warn ? "font-medium text-[var(--ky-danger)]" : "text-[var(--ky-text)]")}>
        {value}
        {hint && <span className={cn("ml-1.5 text-xs font-normal", MUTED)}>{hint}</span>}
      </dd>
    </div>
  );
}

function OpensOverTime({ data, loading, className }: { data: TEmailOverview | null; loading: boolean; className?: string }) {
  const points = (data?.series ?? []).map((p) => ({ ...p, label: new Date(`${p.day}T12:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short" }) }));
  const any = points.some((p) => p.sent || p.opened);
  return (
    <Card title="Sent, opened and clicked per day" icon={ChartSpline} className={className}>
      {loading ? (
        <Skeleton className="h-56" />
      ) : !any ? (
        <EmptyState icon={ChartNoAxesColumn} title="No activity in this period" className="py-8" />
      ) : (
        <>
          <div className="h-56" aria-hidden>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={points} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <defs>
                  <linearGradient id="em-sent" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--ky-brand-solid)" stopOpacity={0.25} />
                    <stop offset="100%" stopColor="var(--ky-brand-solid)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke="var(--ky-border)" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: "var(--ky-text-secondary)" }} tickLine={false} axisLine={false} minTickGap={24} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "var(--ky-text-secondary)" }} tickLine={false} axisLine={false} width={44} />
                <Tooltip
                  contentStyle={{ background: "var(--ky-bg-surface-raised)", border: "1px solid var(--ky-border)", borderRadius: 8, fontSize: 12, color: "var(--ky-text)" }}
                  labelStyle={{ color: "var(--ky-text)", fontWeight: 600 }}
                />
                <Area type="monotone" dataKey="sent" name="Sent" stroke="var(--ky-brand-solid)" strokeWidth={2} fill="url(#em-sent)" />
                <Area type="monotone" dataKey="opened" name="Opened" stroke="#8b5cf6" strokeWidth={2} fill="none" />
                <Area type="monotone" dataKey="clicked" name="Clicked" stroke="#0ea5e9" strokeWidth={2} strokeDasharray="4 3" fill="none" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <ul className={cn("mt-3 flex flex-wrap gap-4 text-xs", MUTED)}>
            <li className="flex items-center gap-1.5">
              <span className="size-2 rounded-full bg-[var(--ky-brand-solid)]" aria-hidden /> Sent {num(data?.totals.sent)}
            </li>
            <li className="flex items-center gap-1.5">
              <span className="size-2 rounded-full bg-violet-500" aria-hidden /> Opened {num(data?.totals.opened)}
            </li>
            <li className="flex items-center gap-1.5">
              <span className="size-2 rounded-full bg-sky-500" aria-hidden /> Clicked {num(data?.totals.clicked)}
            </li>
          </ul>
        </>
      )}
    </Card>
  );
}

