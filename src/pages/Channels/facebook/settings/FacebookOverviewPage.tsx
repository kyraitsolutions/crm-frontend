import {
  ArrowDownRight,
  ArrowUpRight,
  ChartSpline,
  ChevronRight,
  ClipboardList,
  FileText,
  LayoutGrid,
  Minus,
  UserPlus,
  Users,
  Webhook,
  type LucideIcon,
} from "lucide-react";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { FaInstagram } from "react-icons/fa";
import { Link } from "react-router-dom";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { Skeleton } from "@/components/ui/skeleton";
import { FACEBOOK_PATHS } from "@/constants/routes/facebook.path";
import { cn } from "@/lib/utils";
import { ChartCard, ChartEmpty } from "@/pages/Dashboard/home/components/chart-card";
import { formatCount, shortDay } from "@/pages/Dashboard/home/dashboard-home.utils";
import { WA_CARD, WhatsAppPageHeader } from "@/pages/Channels/whatsapp/settings/WhatsAppPageHeader";
import { useAuthStore } from "@/stores";
import { timeAgo } from "@/utils/date.utils";

import { useActiveFacebookPage } from "../utils/pages";
import { facebookOverviewApi, type TFacebookOverview, type TFacebookPeriod } from "./facebook-overview.api";
import { FacebookError, FacebookNotice, FormStatus, MUTED, PageAvatar, RefreshButton } from "./facebook-ui";

// Settings › Facebook › Overview (Figma N7 "Meta Overview"): connected Pages, leads this period
// against the one before, active lead forms; then the Pages and forms lists, leads per day and the
// newest leads. Leads are Kyra's own count; forms (and their all-time totals) come from Meta.

const PERIODS: TFacebookPeriod[] = [7, 30, 90];

function Change({ value }: { value: number | null }) {
  if (value === null) return <span className={cn("text-xs", MUTED)}>Nothing to compare yet</span>;
  const flat = Math.abs(value) < 0.05;
  const Icon = flat ? Minus : value > 0 ? ArrowUpRight : ArrowDownRight;
  return (
    <span className="inline-flex items-center gap-1.5 text-xs">
      <span
        className={cn(
          "inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 font-semibold",
          flat
            ? "bg-[var(--ky-bg-surface-sunken)] text-[var(--ky-text-secondary)]"
            : value > 0
              ? "bg-[var(--ky-success-bg)] text-[var(--ky-success)]"
              : "bg-[var(--ky-warning-bg)] text-[var(--ky-warning)]",
        )}
      >
        <Icon className="size-3" aria-hidden />
        {Math.abs(value).toLocaleString(undefined, { maximumFractionDigits: 1 })}%
      </span>
      <span className={MUTED}>vs previous period</span>
    </span>
  );
}

function Tile({ icon: Icon, label, value, foot }: { icon: LucideIcon; label: string; value: string; foot?: ReactNode }) {
  return (
    <div className={cn(WA_CARD, "flex min-w-0 flex-col gap-2 p-4 sm:p-5")}>
      <p className={cn("flex items-center gap-2 text-[13px] font-medium", MUTED)}>
        <Icon className="size-4" aria-hidden /> {label}
      </p>
      <p className="truncate text-2xl font-semibold tabular-nums leading-8 text-[var(--ky-text)]">{value}</p>
      {foot}
    </div>
  );
}

function CardTitle({ id, icon: Icon, title, action }: { id: string; icon: LucideIcon; title: string; action?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-[var(--ky-border)] px-5 py-4">
      <h2 id={id} className="flex items-center gap-2 text-[15px] font-semibold text-[var(--ky-text)]">
        <Icon className={cn("size-4", MUTED)} aria-hidden /> {title}
      </h2>
      {action}
    </div>
  );
}

function SeeAll({ to, label }: { to: string; label: string }) {
  return (
    <Link to={to} className="inline-flex items-center gap-0.5 rounded-md text-[13px] font-medium text-[var(--ky-primary-text)] outline-none hover:underline focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]">
      {label} <ChevronRight className="size-3.5" aria-hidden />
    </Link>
  );
}

function PagesCard({ data }: { data: TFacebookOverview }) {
  return (
    <section aria-labelledby="fb-pages" className={cn(WA_CARD, "min-w-0 lg:col-span-2")}>
      <CardTitle id="fb-pages" icon={LayoutGrid} title="Connected pages" action={<SeeAll to={FACEBOOK_PATHS.SETTING} label="Manage" />} />
      {data.pages.length === 0 ? (
        <p className={cn("px-5 py-8 text-center text-sm", MUTED)}>No Pages came back from Facebook. Reconnect and tick at least one Page.</p>
      ) : (
        <ul className="divide-y divide-[var(--ky-border)]">
          {data.pages.map((page) => (
            <li key={page.id} className="flex items-center gap-3 px-5 py-3.5">
              <PageAvatar src={page.picture} name={page.name} />
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-medium text-[var(--ky-text)]">
                  <span className="min-w-0 break-words">{page.name}</span>
                  {page.active && data.pages.length > 1 && (
                    <span className="shrink-0 rounded-md bg-[var(--ky-primary-subtle)] px-1.5 py-0.5 text-[11px] font-semibold text-[var(--ky-primary-text)]">Viewing</span>
                  )}
                </p>
                <p className={cn("mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs", MUTED)}>
                  <span className={cn("inline-flex items-center gap-1", page.webhookSubscribed ? "text-[var(--ky-success)]" : "text-[var(--ky-warning)]")}>
                    <Webhook className="size-3" aria-hidden /> {page.webhookSubscribed ? "Receiving leads" : "Not receiving leads"}
                  </span>
                  {page.instagram?.username && (
                    <span className="inline-flex items-center gap-1">
                      <FaInstagram className="size-3" aria-hidden /> @{page.instagram.username}
                    </span>
                  )}
                </p>
              </div>
              <p className="shrink-0 text-right text-sm tabular-nums text-[var(--ky-text)]">
                {formatCount(page.leads)}
                <span className={cn("block text-xs", MUTED)}>{page.leads === 1 ? "lead" : "leads"}</span>
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function FormsCard({ data, pageName }: { data: TFacebookOverview; pageName?: string }) {
  const items = data.forms.items.slice(0, 6);
  return (
    <section aria-labelledby="fb-forms" className={cn(WA_CARD, "min-w-0 lg:col-span-3")}>
      <CardTitle id="fb-forms" icon={ClipboardList} title="Lead forms" action={<SeeAll to={FACEBOOK_PATHS.LEAD_FORMS} label="All forms" />} />
      {data.forms.warning && (
        <div className="px-5 pt-4">
          <FacebookNotice>{data.forms.warning}</FacebookNotice>
        </div>
      )}
      {items.length === 0 ? (
        <p className={cn("px-5 py-8 text-center text-sm", MUTED)}>
          {data.forms.warning ? "Forms will show here once Facebook allows it." : `No lead forms on ${pageName || "this Page"} yet. Create one in Meta Ads Manager.`}
        </p>
      ) : (
        <ul className="divide-y divide-[var(--ky-border)]">
          {items.map((form) => (
            <li key={form.id} className="flex items-center gap-3 px-5 py-3.5">
              <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-[var(--ky-bg-surface-sunken)] text-[var(--ky-text-secondary)]" aria-hidden>
                <FileText className="size-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-[var(--ky-text)]">{form.name || `Form ${form.id}`}</p>
                <p className={cn("mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs", MUTED)}>
                  {form.status ? <FormStatus status={form.status} /> : <span>Not on {pageName || "this Page"}</span>}
                  {form.metaLeads > 0 && <span>{formatCount(form.metaLeads)} all time on Facebook</span>}
                </p>
              </div>
              <p className="shrink-0 text-right text-sm tabular-nums text-[var(--ky-text)]">
                {formatCount(form.leads)}
                <span className={cn("block text-xs", MUTED)}>{form.leads === 1 ? "lead" : "leads"}</span>
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function DayTooltip({ active, payload }: { active?: boolean; payload?: { payload: { date: string; leads: number } }[] }) {
  const point = payload?.[0]?.payload;
  if (!active || !point) return null;
  return (
    <div className="rounded-lg border border-[var(--ky-border)] bg-[var(--ky-bg-surface-raised,var(--ky-bg-surface))] px-3 py-2 text-xs shadow-[var(--ky-shadow-md)]">
      <p className="font-medium text-[var(--ky-text)]">{shortDay(point.date)}</p>
      <p className={MUTED}>
        {formatCount(point.leads)} {point.leads === 1 ? "lead" : "leads"}
      </p>
    </div>
  );
}

function LeadsChart({ data }: { data: TFacebookOverview }) {
  const total = data.leads.current;
  return (
    <ChartCard title="Leads per day" icon={ChartSpline} headline={formatCount(total)} hint={`Facebook leads over the last ${data.period} days`} className="lg:col-span-3">
      {total === 0 ? (
        <ChartEmpty icon={ChartSpline} text="No Facebook leads in this period yet." />
      ) : (
        <div className="h-56" role="img" aria-label={`Leads per day: ${formatCount(total)} in the last ${data.period} days`}>
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data.leads.daily} margin={{ top: 4, right: 4, bottom: 0, left: -24 }}>
              <defs>
                <linearGradient id="ky-fb-leads" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--ky-brand-solid)" stopOpacity={0.22} />
                  <stop offset="100%" stopColor="var(--ky-brand-solid)" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} stroke="var(--ky-border)" strokeDasharray="3 3" />
              <XAxis dataKey="date" tickFormatter={shortDay} tick={{ fontSize: 11, fill: "var(--ky-text-secondary)" }} tickLine={false} axisLine={false} minTickGap={24} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "var(--ky-text-secondary)" }} tickLine={false} axisLine={false} width={48} />
              <Tooltip content={<DayTooltip />} cursor={{ stroke: "var(--ky-border-strong)" }} />
              <Area type="monotone" dataKey="leads" stroke="var(--ky-brand-solid)" strokeWidth={2} fill="url(#ky-fb-leads)" activeDot={{ r: 4, strokeWidth: 2, stroke: "var(--ky-bg-surface)" }} isAnimationActive={false} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </ChartCard>
  );
}

function RecentCard({ data }: { data: TFacebookOverview }) {
  return (
    <section aria-labelledby="fb-recent" className={cn(WA_CARD, "min-w-0 lg:col-span-2")}>
      <CardTitle id="fb-recent" icon={UserPlus} title="Newest leads" action={<SeeAll to={FACEBOOK_PATHS.LEADS} label="All leads" />} />
      {data.recent.length === 0 ? (
        <p className={cn("px-5 py-8 text-center text-sm", MUTED)}>New Lead Ads submissions show up here as they arrive.</p>
      ) : (
        <ul className="divide-y divide-[var(--ky-border)]">
          {data.recent.map((lead) => (
            <li key={lead.id} className="flex items-center gap-3 px-5 py-3">
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-[var(--ky-bg-surface-sunken)] text-xs font-semibold text-[var(--ky-text-secondary)]" aria-hidden>
                {(lead.name || lead.email || "?").trim().charAt(0).toUpperCase()}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-[var(--ky-text)]">{lead.name || lead.email || "No name"}</p>
                <p className={cn("truncate text-xs", MUTED)}>{[lead.formName, data.pages.length > 1 ? lead.pageName : null].filter(Boolean).join(" · ") || "Facebook Lead Ads"}</p>
              </div>
              {lead.createdAt && <span className={cn("shrink-0 text-xs", MUTED)}>{timeAgo(lead.createdAt)}</span>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function OverviewSkeleton() {
  return (
    <div className="space-y-5" aria-hidden>
      <div className="grid gap-4 sm:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-[118px] rounded-2xl" />
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-5">
        <Skeleton className="h-64 rounded-2xl lg:col-span-2" />
        <Skeleton className="h-64 rounded-2xl lg:col-span-3" />
      </div>
    </div>
  );
}

export default function FacebookOverviewPage() {
  const accountId = useAuthStore((state) => state.accountId);
  const { activePage, activePageId } = useActiveFacebookPage();
  const [period, setPeriod] = useState<TFacebookPeriod>(30);
  const [data, setData] = useState<TFacebookOverview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!accountId) return;
    setLoading(true);
    setError(null);
    try {
      setData(await facebookOverviewApi.fetchOverview(String(accountId), period));
    } catch (err) {
      setError((err as { message?: string })?.message || "The Facebook overview couldn't be loaded.");
    } finally {
      setLoading(false);
    }
  }, [accountId, period]);

  useEffect(() => {
    void load();
  }, [load, activePageId]);

  const webhookOff = data?.pages.filter((page) => !page.webhookSubscribed) ?? [];

  return (
    <div className="w-full">
      <WhatsAppPageHeader
        eyebrow="Facebook"
        icon={LayoutGrid}
        title="Overview"
        description="Manage connected pages and review lead activity."
        actions={
          <>
            <div role="radiogroup" aria-label="Period" className="inline-flex rounded-xl border border-[var(--ky-border)] bg-[var(--ky-bg-surface)] p-0.5">
              {PERIODS.map((p) => (
                <button
                  key={p}
                  type="button"
                  role="radio"
                  aria-checked={period === p}
                  onClick={() => setPeriod(p)}
                  className={cn(
                    "h-8 rounded-[10px] px-3 text-[13px] font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]",
                    period === p ? "bg-[var(--ky-primary-subtle)] text-[var(--ky-primary-text)]" : "text-[var(--ky-text-secondary)] hover:text-[var(--ky-text)]",
                  )}
                >
                  {p} days
                </button>
              ))}
            </div>
            <RefreshButton onClick={() => void load()} loading={loading} />
          </>
        }
      />

      {loading && !data ? (
        <OverviewSkeleton />
      ) : error && !data ? (
        <FacebookError message={error} onRetry={() => void load()} />
      ) : data ? (
        <div className={cn("space-y-5 transition-opacity", loading && "opacity-60")}>
          {webhookOff.length > 0 && (
            <FacebookNotice>
              {webhookOff.length === 1 ? webhookOff[0].name : `${webhookOff.length} Pages`} {webhookOff.length === 1 ? "isn't" : "aren't"} sending new leads to Kyra.{" "}
              <Link to={FACEBOOK_PATHS.SETTING} className="font-medium underline underline-offset-2">
                Check the connection
              </Link>
            </FacebookNotice>
          )}

          <div className="grid grid-cols-1 gap-4 [&>*]:min-w-0 sm:grid-cols-3">
            <Tile
              icon={LayoutGrid}
              label="Connected pages"
              value={formatCount(data.pages.length)}
              foot={<span className={cn("text-xs", MUTED)}>{formatCount(data.pages.length - webhookOff.length)} receiving leads</span>}
            />
            <Tile icon={Users} label={`Leads · ${data.period} days`} value={formatCount(data.leads.current)} foot={<Change value={data.leads.change} />} />
            <Tile
              icon={ClipboardList}
              label="Active lead forms"
              value={formatCount(data.forms.active)}
              foot={
                <span className={cn("truncate text-xs", MUTED)}>
                  {data.forms.warning ? "Facebook didn't share the forms" : `of ${formatCount(data.forms.total)} on ${activePage?.name || "this Page"}`}
                </span>
              }
            />
          </div>

          <div className="grid grid-cols-1 gap-4 [&>*]:min-w-0 lg:grid-cols-5">
            <PagesCard data={data} />
            <FormsCard data={data} pageName={activePage?.name} />
          </div>

          <div className="grid grid-cols-1 gap-4 [&>*]:min-w-0 lg:grid-cols-5">
            <LeadsChart data={data} />
            <RecentCard data={data} />
          </div>

          <p className={cn("text-xs", MUTED)}>
            Leads are the ones Kyra received from Facebook Lead Ads, checked {timeAgo(data.checkedAt)}. Form totals "on Facebook" are Meta's own count, all time.
          </p>
        </div>
      ) : null}
    </div>
  );
}
