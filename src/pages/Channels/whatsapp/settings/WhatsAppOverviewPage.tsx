import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  BadgeCheck,
  Building2,
  ChartSpline,
  CheckCheck,
  CheckCircle2,
  ChevronRight,
  CircleDashed,
  Eye,
  Gauge,
  Globe,
  Inbox,
  Layers,
  LayoutDashboard,
  Loader2,
  Mail,
  MapPin,
  Megaphone,
  MessageSquareText,
  MessagesSquare,
  Minus,
  RefreshCw,
  Send,
  ShieldCheck,
  Smartphone,
  Star,
  Zap,
  XCircle,
  type LucideIcon,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Area, AreaChart, CartesianGrid, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { Skeleton } from "@/components/ui/skeleton";
import { LIVE_CHAT_PATHS } from "@/constants/routes/livechat.path";
import { WHATSAPP_MARKETING_PATHS } from "@/constants/routes/whatsapp-marketing.path";
import { cn } from "@/lib/utils";
import { ChartCard, ChartEmpty } from "@/pages/Dashboard/home/components/chart-card";
import { formatCount, shortDay } from "@/pages/Dashboard/home/dashboard-home.utils";
import { hasPermission, PERMISSIONS } from "@/rbac";
import { ToastMessageService } from "@/services";
import { useAuthStore } from "@/stores";
import { useAccountAccessStore } from "@/stores/account-access.store";
import { timeAgo } from "@/utils/date.utils";

import { AccountDetails, ACCOUNT_MODE, NAME_STATUS, PlanCards, receivingState } from "./WhatsAppAccountDetails";
import { WA_BUTTON, WA_CARD, WhatsAppPageHeader } from "./WhatsAppPageHeader";
import { WHATSAPP_SETTINGS_BASE } from "./whatsapp-settings-nav";
import { whatsappOverviewApi, type TOverviewPeriod, type TWhatsAppOverview } from "./whatsapp-overview.api";

// Settings › WhatsApp › Overview (structure from Figma N7 "WhatsApp Overview": account health,
// figure tiles, trend, table). Health of the connected number, message figures against the
// previous period, a daily trend, the business profile, and shortcuts into the other pages.

const MUTED = "text-[var(--ky-text-secondary)]";
const PERIODS: TOverviewPeriod[] = [7, 30, 90];
const toast = new ToastMessageService();

const QUALITY: Record<string, { label: string; tone: Tone; hint: string }> = {
  GREEN: { label: "High", tone: "good", hint: "Customers rate your messages well." },
  YELLOW: { label: "Medium", tone: "warn", hint: "Some customers blocked or reported you. Send fewer, more relevant messages." },
  RED: { label: "Low", tone: "bad", hint: "WhatsApp may limit sending soon. Pause marketing and review templates." },
};

type Tone = "good" | "warn" | "bad" | "neutral";
const TONE: Record<Tone, { text: string; bg: string; icon: LucideIcon }> = {
  good: { text: "text-[var(--ky-success)]", bg: "bg-[color-mix(in_oklab,var(--ky-success)_14%,var(--ky-bg-surface))]", icon: CheckCircle2 },
  warn: { text: "text-[var(--ky-warning)]", bg: "bg-[color-mix(in_oklab,var(--ky-warning)_16%,var(--ky-bg-surface))]", icon: AlertTriangle },
  bad: { text: "text-[var(--ky-danger)]", bg: "bg-[color-mix(in_oklab,var(--ky-danger)_14%,var(--ky-bg-surface))]", icon: XCircle },
  neutral: { text: MUTED, bg: "bg-[var(--ky-bg-surface-sunken)]", icon: CircleDashed },
};

const tier = (value: string | null) => {
  if (!value) return null;
  const raw = value.replace(/^TIER_/, "");
  if (/unlimited/i.test(raw)) return "Unlimited";
  const n = Number(raw.replace(/k$/i, "000"));
  return Number.isFinite(n) ? `${n.toLocaleString()} customers / day` : raw.replace(/_/g, " ").toLowerCase();
};

const percent = (value: number | null) => (value == null ? "—" : `${value.toLocaleString(undefined, { maximumFractionDigits: 1 })}%`);

/** Change against the previous period; for "lower is better" figures (failed) the colour flips. */
function Delta({ now, before, points, lowerIsBetter }: { now: number | null; before: number | null; points?: boolean; lowerIsBetter?: boolean }) {
  if (now == null || before == null) return <span className={cn("text-xs", MUTED)}>No earlier data</span>;
  const diff = points ? now - before : before === 0 ? (now === 0 ? 0 : null) : ((now - before) / before) * 100;
  if (diff == null) return <span className={cn("text-xs", MUTED)}>New this period</span>;
  const flat = Math.abs(diff) < 0.05;
  const good = flat ? null : lowerIsBetter ? diff < 0 : diff > 0;
  const Icon = flat ? Minus : diff > 0 ? ArrowUpRight : ArrowDownRight;
  return (
    <span className="inline-flex items-center gap-1.5 text-xs">
      <span
        className={cn(
          "inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 font-semibold",
          good == null ? "bg-[var(--ky-bg-surface-sunken)] text-[var(--ky-text-secondary)]" : good ? TONE.good.bg + " " + TONE.good.text : TONE.bad.bg + " " + TONE.bad.text,
        )}
      >
        <Icon className="size-3" aria-hidden />
        {Math.abs(diff).toLocaleString(undefined, { maximumFractionDigits: 1 })}
        {points ? " pts" : "%"}
      </span>
      <span className={MUTED}>vs previous period</span>
    </span>
  );
}

function Tile({ icon: Icon, label, value, delta, hint }: { icon: LucideIcon; label: string; value: string; delta: ReactNode; hint?: string }) {
  return (
    <div className={cn(WA_CARD, "flex flex-col gap-2 p-4 sm:p-5")} title={hint}>
      <p className={cn("flex items-center gap-2 text-[13px] font-medium", MUTED)}>
        <Icon className="size-4" aria-hidden /> {label}
      </p>
      <p className="text-2xl font-semibold tabular-nums leading-8 text-[var(--ky-text)]">{value}</p>
      {delta}
    </div>
  );
}

function HealthItem({ icon: Icon, label, value, tone, hint, action }: { icon: LucideIcon; label: string; value: string; tone: Tone; hint?: string; action?: ReactNode }) {
  const StateIcon = TONE[tone].icon;
  return (
    <div className="flex min-w-0 items-start gap-3 border-l border-t border-[var(--ky-border)] px-4 py-3.5 sm:px-5">
      <Icon className={cn("mt-0.5 size-4 shrink-0", MUTED)} aria-hidden />
      <div className="min-w-0">
        <p className={cn("text-xs", MUTED)}>{label}</p>
        <p className={cn("mt-0.5 flex items-start gap-1.5 text-sm font-semibold", tone === "neutral" ? "text-[var(--ky-text)]" : TONE[tone].text)}>
          {tone !== "neutral" && <StateIcon className="mt-0.5 size-3.5 shrink-0" aria-hidden />}
          <span className="min-w-0 break-words">{value}</span>
        </p>
        {hint && <p className={cn("mt-0.5 text-xs", MUTED)}>{hint}</p>}
        {action}
      </div>
    </div>
  );
}

type TrendPoint = { date: string; sent: number; received: number };

function TrendTooltip({ active, payload }: { active?: boolean; payload?: { payload: TrendPoint }[] }) {
  const point = payload?.[0]?.payload;
  if (!active || !point) return null;
  return (
    <div className="rounded-lg border border-[var(--ky-border)] bg-[var(--ky-bg-surface-raised,var(--ky-bg-surface))] px-3 py-2 text-xs shadow-[var(--ky-shadow-md)]">
      <p className="font-medium text-[var(--ky-text)]">{shortDay(point.date)}</p>
      <p className="mt-1 flex items-center gap-2 text-[var(--ky-text)]">
        <span className="h-0.5 w-3 rounded bg-[var(--ky-brand-solid)]" aria-hidden /> {formatCount(point.sent)} sent
      </p>
      <p className="mt-0.5 flex items-center gap-2 text-[var(--ky-text)]">
        <span className="h-0.5 w-3 rounded bg-[var(--ky-text-secondary)]" aria-hidden /> {formatCount(point.received)} received
      </p>
    </div>
  );
}

function TrendCard({ data }: { data: TWhatsAppOverview }) {
  const points = data.messages.trend;
  const hasData = points.some((p) => p.sent || p.received);
  const total = data.messages.current.sent + data.messages.current.received;
  return (
    <ChartCard
      title="Messages per day"
      icon={ChartSpline}
      className="lg:col-span-2"
      headline={<p className="text-2xl font-semibold tabular-nums text-[var(--ky-text)]">{formatCount(total)}</p>}
      hint={`Sent and received over the last ${data.period.days} days`}
    >
      {!hasData ? (
        <ChartEmpty icon={ChartSpline} text="No WhatsApp messages in this period yet." />
      ) : (
        <>
          <div className="h-56" role="img" aria-label={`Messages per day: ${formatCount(data.messages.current.sent)} sent, ${formatCount(data.messages.current.received)} received`}>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={points} margin={{ top: 4, right: 4, bottom: 0, left: -24 }}>
                <defs>
                  <linearGradient id="ky-wa-sent" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--ky-brand-solid)" stopOpacity={0.22} />
                    <stop offset="100%" stopColor="var(--ky-brand-solid)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke="var(--ky-border)" strokeDasharray="3 3" />
                <XAxis dataKey="date" tickFormatter={shortDay} tick={{ fontSize: 11, fill: "var(--ky-text-secondary)" }} tickLine={false} axisLine={false} minTickGap={24} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "var(--ky-text-secondary)" }} tickLine={false} axisLine={false} width={48} />
                <Tooltip content={<TrendTooltip />} cursor={{ stroke: "var(--ky-border-strong)" }} />
                <Line type="monotone" dataKey="received" stroke="var(--ky-text-secondary)" strokeWidth={2} dot={false} activeDot={{ r: 4, strokeWidth: 2, stroke: "var(--ky-bg-surface)" }} isAnimationActive={false} />
                <Area type="monotone" dataKey="sent" stroke="var(--ky-brand-solid)" strokeWidth={2} fill="url(#ky-wa-sent)" activeDot={{ r: 4, strokeWidth: 2, stroke: "var(--ky-bg-surface)" }} isAnimationActive={false} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <ul className={cn("mt-3 flex flex-wrap gap-4 text-xs", MUTED)} aria-label="Legend">
            <li className="flex items-center gap-1.5">
              <span className="h-0.5 w-4 rounded bg-[var(--ky-brand-solid)]" aria-hidden /> Sent ({formatCount(data.messages.current.sent)})
            </li>
            <li className="flex items-center gap-1.5">
              <span className="h-0.5 w-4 rounded bg-[var(--ky-text-secondary)]" aria-hidden /> Received ({formatCount(data.messages.current.received)})
            </li>
          </ul>
        </>
      )}
    </ChartCard>
  );
}

function Shortcut({ to, icon: Icon, title, detail, warn }: { to: string; icon: LucideIcon; title: string; detail: string; warn?: string }) {
  return (
    <li>
      <Link to={to} className="group flex items-center gap-3 rounded-xl px-3 py-3 outline-none transition-colors hover:bg-[var(--ky-bg-surface-sunken)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]">
        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-[var(--ky-bg-surface-sunken)] text-[var(--ky-text-secondary)] group-hover:text-[var(--ky-text)]">
          <Icon className="size-4" aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-medium text-[var(--ky-text)]">{title}</span>
          <span className={cn("block truncate text-xs", MUTED)}>{detail}</span>
          {warn && (
            <span className="mt-0.5 flex items-center gap-1 text-xs text-[var(--ky-warning)]">
              <AlertTriangle className="size-3" aria-hidden /> {warn}
            </span>
          )}
        </span>
        <ChevronRight className={cn("size-4 shrink-0", MUTED)} aria-hidden />
      </Link>
    </li>
  );
}

function Row({ icon: Icon, label, children }: { icon: LucideIcon; label: string; children: ReactNode }) {
  return (
    <div className="flex items-start gap-3 py-3">
      <Icon className={cn("mt-0.5 size-4 shrink-0", MUTED)} aria-hidden />
      <dt className={cn("w-32 shrink-0 text-sm", MUTED)}>{label}</dt>
      <dd className="min-w-0 flex-1 break-words text-sm text-[var(--ky-text)]">{children}</dd>
    </div>
  );
}

const CAMPAIGN_STATUS: Record<string, string> = { completed: "Completed", running: "Sending", scheduled: "Scheduled", draft: "Draft", paused: "Paused", failed: "Failed", canceled: "Cancelled", queued: "Queued" };

function OverviewSkeleton() {
  return (
    <div className="space-y-5" aria-busy="true" aria-label="Loading WhatsApp overview">
      <Skeleton className="h-20 rounded-2xl" />
      <div className="grid grid-cols-1 gap-4 [&>*]:min-w-0 sm:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-28 rounded-2xl" />
        ))}
      </div>
      <Skeleton className="h-72 rounded-2xl" />
    </div>
  );
}

export default function WhatsAppOverviewPage() {
  const accountId = useAuthStore((state) => state.accountId) as string | null;
  const [days, setDays] = useState<TOverviewPeriod>(30);
  const [data, setData] = useState<TWhatsAppOverview | null>(null);
  const [error, setError] = useState<{ message: string; status?: number } | null>(null);
  const [loading, setLoading] = useState(true);
  const [checking, setChecking] = useState(false);
  const [fixing, setFixing] = useState(false);
  const permissions = useAccountAccessStore((state) => state.permissions);
  const canEdit = hasPermission(permissions ?? [], [PERMISSIONS.WHATSAPP.UPDATE, PERMISSIONS.INTEGRATIONS.UPDATE]);

  const load = useCallback(async (refresh = false) => {
    if (!accountId) return;
    setLoading(true);
    setError(null);
    try {
      setData(await whatsappOverviewApi.fetchOverview(accountId, days, refresh));
    } catch (err) {
      const e = err as { message?: string; status?: number };
      setError({ message: e?.message || "The overview couldn't be loaded.", status: e?.status });
    } finally {
      setLoading(false);
    }
  }, [accountId, days]);

  useEffect(() => {
    void load();
  }, [load]);

  const checkNow = async () => {
    setChecking(true);
    await load(true);
    setChecking(false);
  };

  const fixReceiving = async () => {
    if (!accountId) return;
    setFixing(true);
    try {
      await whatsappOverviewApi.resubscribeWebhook(accountId);
      toast.success("Fixed. Customer messages will reach Kyra again.");
      await load(true);
    } catch (err) {
      toast.error((err as { message?: string })?.message || "Couldn't fix it. Reconnect WhatsApp from Integrations.");
    } finally {
      setFixing(false);
    }
  };

  const health = useMemo(() => {
    if (!data) return [];
    const phone = data.account.phone;
    const q = phone.qualityRating ? QUALITY[phone.qualityRating] : null;
    const receiving = receivingState(data.account);
    const lastIn = data.account.lastInboundAt ? `Last customer message ${timeAgo(data.account.lastInboundAt)}` : undefined;
    return [
      receiving === "receiving"
        ? { icon: Smartphone, label: "Messages in", value: "Receiving", tone: "good" as Tone, hint: lastIn }
        : receiving === "unknown"
          ? { icon: Smartphone, label: "Messages in", value: "Couldn't check", tone: "neutral" as Tone, hint: "WhatsApp didn't answer. Try Check now." }
          : { icon: Smartphone, label: "Messages in", value: "Not receiving", tone: "warn" as Tone, hint: "Kyra isn't subscribed to your WhatsApp account, so customer messages don't arrive.", fix: true },
      { icon: Star, label: "Quality rating", value: q?.label ?? "Not rated yet", tone: (q?.tone ?? "neutral") as Tone, hint: q?.hint },
      { icon: Gauge, label: "Messaging limit", value: tier(phone.messagingLimitTier) ?? "Not set yet", tone: "neutral" as Tone, hint: "New customers you can start chats with in 24 hours." },
      {
        icon: ShieldCheck,
        label: "Account mode",
        value: phone.accountMode ? ACCOUNT_MODE[phone.accountMode] ?? phone.accountMode : "—",
        tone: (phone.accountMode === "LIVE" ? "good" : phone.accountMode ? "warn" : "neutral") as Tone,
        hint: phone.accountMode && phone.accountMode !== "LIVE" ? "Test numbers can only message a few verified phones." : undefined,
      },
      {
        icon: BadgeCheck,
        label: "Display name",
        value: phone.verifiedName || "—",
        tone: (phone.nameStatus && !["APPROVED", "AVAILABLE_WITHOUT_REVIEW"].includes(phone.nameStatus) ? "warn" : "neutral") as Tone,
        hint: phone.nameStatus ? NAME_STATUS[phone.nameStatus] ?? phone.nameStatus.toLowerCase().replace(/_/g, " ") : undefined,
      },
    ];
  }, [data]);

  const notConnected = error?.status === 424;

  return (
    <div className="mx-auto max-w-7xl">
      <WhatsAppPageHeader
        icon={LayoutDashboard}
        title="Overview"
        description="How your WhatsApp number is doing: its health, the messages it sends and receives, and what's set up."
        actions={
          <>
            <div role="radiogroup" aria-label="Period" className="inline-flex rounded-xl border border-[var(--ky-border)] bg-[var(--ky-bg-surface)] p-0.5">
              {PERIODS.map((p) => (
                <button
                  key={p}
                  type="button"
                  role="radio"
                  aria-checked={days === p}
                  onClick={() => setDays(p)}
                  className={cn(
                    "h-8 rounded-[10px] px-3 text-[13px] font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]",
                    days === p ? "bg-[var(--ky-primary-subtle)] text-[var(--ky-primary-text)]" : "text-[var(--ky-text-secondary)] hover:text-[var(--ky-text)]",
                  )}
                >
                  {p} days
                </button>
              ))}
            </div>
            <button type="button" onClick={() => void checkNow()} disabled={checking || loading} className={WA_BUTTON} title={data?.account.live.checkedAt ? `Checked with WhatsApp ${timeAgo(data.account.live.checkedAt)}` : undefined}>
              <RefreshCw className={cn("size-4", checking && "animate-spin")} aria-hidden /> {checking ? "Checking…" : "Check now"}
            </button>
            <Link to={LIVE_CHAT_PATHS.getInbox(String(accountId || ""), "whatsapp")} className={WA_BUTTON}>
              <Inbox className="size-4" aria-hidden /> Open inbox
            </Link>
          </>
        }
      />

      {loading && !data ? (
        <OverviewSkeleton />
      ) : error ? (
        <div className={cn(WA_CARD, "flex flex-col items-center gap-3 px-6 py-12 text-center")} role="alert">
          <AlertTriangle className="size-6 text-[var(--ky-warning)]" aria-hidden />
          <p className="text-sm font-medium text-[var(--ky-text)]">{error.message}</p>
          {notConnected ? (
            <Link to={WHATSAPP_SETTINGS_BASE} className={WA_BUTTON}>
              Connect WhatsApp
            </Link>
          ) : (
            <button type="button" onClick={() => void load()} className={WA_BUTTON}>
              <RefreshCw className="size-4" aria-hidden /> Try again
            </button>
          )}
        </div>
      ) : data ? (
        <div className={cn("space-y-5 transition-opacity", loading && "opacity-60")}>
          {data.account.live.error && (
            <p role="status" className="flex items-start gap-2 rounded-xl border border-[var(--ky-border)] bg-[var(--ky-warning-bg)] px-4 py-3 text-sm text-[var(--ky-warning)]">
              <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
              <span>
                {data.account.live.error}
                {data.account.live.checkedAt && <span className={MUTED}> Last checked {timeAgo(data.account.live.checkedAt)}.</span>}
              </span>
            </p>
          )}

          {/* Account health */}
          <section aria-labelledby="wa-health" className={cn(WA_CARD, "overflow-hidden")}>
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 sm:px-5">
              <h2 id="wa-health" className="text-[15px] font-semibold text-[var(--ky-text)]">
                Account health
              </h2>
              <p className={cn("text-xs", MUTED)}>
                {data.account.phone.display} · {data.account.business.name || data.account.waba.name}
                {data.account.live.checkedAt && ` · checked with WhatsApp ${timeAgo(data.account.live.checkedAt)}`}
              </p>
            </div>
            {/* Cells draw their own top/left lines; -mt/-ml tucks the outer ones under the card edge. */}
            <div className="-ml-px -mt-px grid sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5">
              {health.map(({ fix, ...item }: (typeof health)[number] & { fix?: boolean }) => (
                <HealthItem
                  key={item.label}
                  {...item}
                  action={
                    fix && canEdit ? (
                      <button type="button" onClick={() => void fixReceiving()} disabled={fixing} className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-[var(--ky-primary-text)] hover:underline disabled:opacity-60">
                        {fixing ? <Loader2 className="size-3 animate-spin" aria-hidden /> : <Zap className="size-3" aria-hidden />}
                        {fixing ? "Fixing…" : "Fix now"}
                      </button>
                    ) : undefined
                  }
                />
              ))}
            </div>
          </section>

          {/* Figures */}
          <section aria-label="Message figures" className="grid grid-cols-1 gap-4 [&>*]:min-w-0 sm:grid-cols-2 xl:grid-cols-3">
            <Tile icon={Send} label="Sent" value={formatCount(data.messages.current.sent)} delta={<Delta now={data.messages.current.sent} before={data.messages.previous.sent} />} />
            <Tile icon={CheckCheck} label="Delivered" value={percent(data.messages.current.deliveredRate)} delta={<Delta points now={data.messages.current.deliveredRate} before={data.messages.previous.deliveredRate} />} hint="Share of sent messages that reached the phone" />
            <Tile icon={Eye} label="Read" value={percent(data.messages.current.readRate)} delta={<Delta points now={data.messages.current.readRate} before={data.messages.previous.readRate} />} hint="Share of sent messages opened (only when the customer shares read receipts)" />
            <Tile icon={XCircle} label="Failed" value={percent(data.messages.current.failedRate)} delta={<Delta points lowerIsBetter now={data.messages.current.failedRate} before={data.messages.previous.failedRate} />} />
            <Tile icon={MessagesSquare} label="Received" value={formatCount(data.messages.current.received)} delta={<Delta now={data.messages.current.received} before={data.messages.previous.received} />} />
            <Tile
              icon={Inbox}
              label="New chats"
              value={formatCount(data.chats.started)}
              delta={<span className={cn("text-xs", MUTED)}>{formatCount(data.chats.replyWindowOpen)} with the reply window open now</span>}
            />
          </section>

          {/* Trend + set-up */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-3 [&>*]:min-w-0">
            <TrendCard data={data} />
            <section aria-labelledby="wa-setup" className={cn(WA_CARD, "p-2")}>
              <h2 id="wa-setup" className="px-3 pb-1 pt-3 text-[15px] font-semibold text-[var(--ky-text)]">
                Set up
              </h2>
              <ul className="space-y-0.5">
                <Shortcut
                  to={`${WHATSAPP_SETTINGS_BASE}/template-messages`}
                  icon={Layers}
                  title="Templates"
                  detail={`${data.templates.approved} approved · ${data.templates.pending} in review`}
                  warn={data.templates.rejected ? `${data.templates.rejected} rejected: fix and resubmit` : data.templates.approved ? undefined : "No approved template: you can't start chats yet"}
                />
                <Shortcut to={`${WHATSAPP_SETTINGS_BASE}/canned-messages`} icon={MessageSquareText} title="Saved replies" detail={data.cannedReplies ? `${data.cannedReplies} saved · type / in a chat` : "None yet · answer common questions in one tap"} />
                <Shortcut to={`${WHATSAPP_SETTINGS_BASE}/optin`} icon={CheckCheck} title="Opt-in & opt-out" detail="Keywords customers send to stop or allow messages" />
                <Shortcut to={`${WHATSAPP_SETTINGS_BASE}/chat-setting`} icon={MessagesSquare} title="Live chat rules" detail="Working hours, assignment, auto-close" />
              </ul>
            </section>
          </div>

          {/* Account details (from the old WhatsApp screen) */}
          <AccountDetails data={data} onFix={() => void fixReceiving()} fixing={fixing} canEdit={canEdit} />

          {/* Profile + plan */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 [&>*]:min-w-0">
            <section aria-labelledby="wa-profile" className={cn(WA_CARD, "p-5")}>
              <div className="flex items-center gap-3">
                {data.account.profile.profilePictureUrl ? (
                  <img src={data.account.profile.profilePictureUrl} alt="" className="size-12 rounded-full object-cover" />
                ) : (
                  <span className="grid size-12 place-items-center rounded-full bg-[var(--ky-bg-surface-sunken)] text-base font-semibold text-[var(--ky-text-secondary)]" aria-hidden>
                    {(data.account.phone.verifiedName || "W").charAt(0)}
                  </span>
                )}
                <div className="min-w-0">
                  <h2 id="wa-profile" className="flex items-start gap-1.5 break-words text-[15px] font-semibold text-[var(--ky-text)]">
                    {data.account.phone.verifiedName || "Business profile"}
                    {data.account.phone.isOfficialBusinessAccount && <BadgeCheck className="size-4 text-[var(--ky-success)]" aria-label="Official business account" />}
                  </h2>
                  <p className={cn("text-xs", MUTED)}>What customers see in WhatsApp</p>
                </div>
              </div>
              <dl className="mt-3 divide-y divide-[var(--ky-border)]">
                <Row icon={MessageSquareText} label="About">{data.account.profile.about || <span className={MUTED}>Not set</span>}</Row>
                <Row icon={Building2} label="Description">{data.account.profile.description || <span className={MUTED}>Not set</span>}</Row>
                <Row icon={Mail} label="Email">{data.account.profile.email || <span className={MUTED}>Not set</span>}</Row>
                <Row icon={MapPin} label="Address">{data.account.profile.address || <span className={MUTED}>Not set</span>}</Row>
                <Row icon={Globe} label="Website">
                  {data.account.profile.websites.length ? (
                    data.account.profile.websites.map((site) => (
                      <a key={site} href={site} target="_blank" rel="noreferrer" className="block truncate text-[var(--ky-primary-text)] hover:underline">
                        {site.replace(/^https?:\/\//, "")}
                      </a>
                    ))
                  ) : (
                    <span className={MUTED}>Not set</span>
                  )}
                </Row>
              </dl>
            </section>

            <PlanCards />
          </div>

          {/* Campaigns */}
          <section aria-labelledby="wa-campaigns" className={WA_CARD}>
            <div className="flex items-center justify-between gap-2 px-5 pb-2 pt-4">
              <h2 id="wa-campaigns" className="flex items-center gap-2 text-[15px] font-semibold text-[var(--ky-text)]">
                <Megaphone className={cn("size-4", MUTED)} aria-hidden /> Recent campaigns
              </h2>
              <Link to={WHATSAPP_MARKETING_PATHS.campaigns(String(accountId || ""))} className="text-sm font-medium text-[var(--ky-primary-text)] hover:underline">
                All campaigns
              </Link>
            </div>
            {data.campaigns.length ? (
              <div className="overflow-x-auto px-2 pb-2">
                <table className="w-full min-w-[560px] text-sm">
                  <thead>
                    <tr className={cn("text-left text-xs", MUTED)}>
                      <th className="px-3 py-2 font-medium">Campaign</th>
                      <th className="px-3 py-2 text-right font-medium">Recipients</th>
                      <th className="px-3 py-2 text-right font-medium">Delivered</th>
                      <th className="px-3 py-2 text-right font-medium">Read</th>
                      <th className="px-3 py-2 text-right font-medium">Replied</th>
                      <th className="px-3 py-2 font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--ky-border)]">
                    {data.campaigns.map((c) => (
                      <tr key={c.id} className="text-[var(--ky-text)]">
                        <td className="max-w-[220px] truncate px-3 py-3.5 font-medium">{c.name}</td>
                        <td className="px-3 py-3.5 text-right tabular-nums">{formatCount(c.recipients)}</td>
                        <td className="px-3 py-3.5 text-right tabular-nums">{formatCount(c.delivered)}</td>
                        <td className="px-3 py-3.5 text-right tabular-nums">{formatCount(c.read)}</td>
                        <td className="px-3 py-3.5 text-right tabular-nums">{formatCount(c.replied)}</td>
                        <td className="px-3 py-3.5">
                          <span className="rounded-md bg-[var(--ky-bg-surface-sunken)] px-2 py-0.5 text-xs font-medium">{CAMPAIGN_STATUS[String(c.status).toLowerCase()] ?? c.status}</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className={cn("px-5 pb-5 text-sm", MUTED)}>No campaigns yet. Send an approved template to many customers from WhatsApp Marketing.</p>
            )}
          </section>
        </div>
      ) : null}
    </div>
  );
}
