import { BellRing, ChartSpline, Coins, Gauge, Megaphone, MousePointerClick, UserPlus, Wallet } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Bar, CartesianGrid, ComposedChart, Area, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { Skeleton } from "@/components/ui/skeleton";
import { FACEBOOK_PATHS } from "@/constants/routes/facebook.path";
import { cn } from "@/lib/utils";
import { ChartCard, ChartEmpty } from "@/pages/Dashboard/home/components/chart-card";
import { formatCount, shortDay } from "@/pages/Dashboard/home/dashboard-home.utils";
import { WA_CARD, WA_THEAD, WhatsAppPageHeader } from "@/pages/Channels/whatsapp/settings/WhatsAppPageHeader";
import { useAuthStore } from "@/stores";
import type { ApiError } from "@/types";
import { timeAgo } from "@/utils/date.utils";

import { CardTitle, Change, PeriodPicker, SeeAll, Tile, type TPeriod } from "../settings/facebook-cards";
import { FacebookError, FacebookNotice, MUTED, RefreshButton } from "../settings/facebook-ui";
import { useMetaAdsStore } from "../store/meta-ads.store";
import { AdAccountPicker, CreateAdButton, ALERT_KIND_LABEL, AdsGate, BudgetBar, DeliveryPill, formatMoney, formatPercent, needsReconnect, ReconnectButton } from "./ads-ui";
import { metaAdsApi, type TAdsOverview } from "./meta-ads.api";

// Channels › Facebook › Ads › Overview: spend and results for the period against the one before,
// money left under the spending limit, spend per day, the campaigns spending most and the latest
// budget alerts. Figures come live from Meta, in the ad account's currency and time zone.


function SpendTooltip({ active, payload, currency }: { active?: boolean; payload?: { payload: TAdsOverview["daily"][number] }[]; currency: string | null }) {
  const point = payload?.[0]?.payload;
  if (!active || !point) return null;
  return (
    <div className="rounded-lg border border-[var(--ky-border)] bg-[var(--ky-bg-surface-raised,var(--ky-bg-surface))] px-3 py-2 text-xs shadow-[var(--ky-shadow-md)]">
      <p className="font-medium text-[var(--ky-text)]">{shortDay(point.date)}</p>
      <p className={MUTED}>Spend {formatMoney(point.spend, currency)}</p>
      <p className={MUTED}>
        {formatCount(point.leads)} {point.leads === 1 ? "lead" : "leads"} · {formatCount(point.clicks)} clicks
      </p>
    </div>
  );
}

function SpendChart({ data }: { data: TAdsOverview }) {
  const currency = data.account.currency;
  return (
    <ChartCard title="Spend per day" icon={ChartSpline} headline={formatMoney(data.totals.spend, currency)} hint={`Last ${data.period} days, with leads per day`} className="lg:col-span-3">
      {data.totals.spend === 0 ? (
        <ChartEmpty icon={ChartSpline} text="No ad spend in this period." />
      ) : (
        <div className="h-60" role="img" aria-label={`Spend per day: ${formatMoney(data.totals.spend, currency)} in the last ${data.period} days`}>
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={data.daily} margin={{ top: 4, right: 4, bottom: 0, left: -12 }}>
              <defs>
                <linearGradient id="ky-ads-spend" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--ky-brand-solid)" stopOpacity={0.22} />
                  <stop offset="100%" stopColor="var(--ky-brand-solid)" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} stroke="var(--ky-border)" strokeDasharray="3 3" />
              <XAxis dataKey="date" tickFormatter={shortDay} tick={{ fontSize: 11, fill: "var(--ky-text-secondary)" }} tickLine={false} axisLine={false} minTickGap={24} />
              <YAxis yAxisId="spend" tickFormatter={(v: number) => formatMoney(v, currency, true)} tick={{ fontSize: 11, fill: "var(--ky-text-secondary)" }} tickLine={false} axisLine={false} width={64} />
              <YAxis yAxisId="leads" orientation="right" allowDecimals={false} hide />
              <Tooltip content={<SpendTooltip currency={currency} />} cursor={{ stroke: "var(--ky-border-strong)" }} />
              <Bar yAxisId="leads" dataKey="leads" fill="var(--ky-info)" fillOpacity={0.35} radius={[3, 3, 0, 0]} maxBarSize={14} isAnimationActive={false} />
              <Area yAxisId="spend" type="monotone" dataKey="spend" stroke="var(--ky-brand-solid)" strokeWidth={2} fill="url(#ky-ads-spend)" isAnimationActive={false} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      )}
    </ChartCard>
  );
}

function AlertsCard({ data }: { data: TAdsOverview }) {
  return (
    <section aria-labelledby="ads-alerts" className={cn(WA_CARD, "min-w-0 lg:col-span-2")}>
      <CardTitle id="ads-alerts" icon={BellRing} title="Budget alerts" action={<SeeAll to={FACEBOOK_PATHS.BUDGET_ALERTS} label="Settings" />} />
      {data.alerts.length === 0 ? (
        <p className={cn("px-5 py-8 text-center text-sm", MUTED)}>No budget alerts lately. Kyra checks every hour and tells you before money runs out.</p>
      ) : (
        <ul className="divide-y divide-[var(--ky-border)]">
          {data.alerts.map((alert) => (
            <li key={alert.id} className="flex items-center gap-3 px-5 py-3">
              <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-[var(--ky-warning-bg)] text-[var(--ky-warning)]" aria-hidden>
                <BellRing className="size-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-[var(--ky-text)]">{alert.entityName || ALERT_KIND_LABEL[alert.kind]}</p>
                <p className={cn("truncate text-xs", MUTED)}>
                  {ALERT_KIND_LABEL[alert.kind]}
                  {alert.percentLeft != null && ` · ${formatPercent(alert.percentLeft)} left`}
                </p>
              </div>
              <span className={cn("shrink-0 text-xs", MUTED)}>{timeAgo(alert.sentAt)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function CampaignsCard({ data }: { data: TAdsOverview }) {
  const currency = data.account.currency;
  const rows = data.campaigns.top;
  return (
    <section aria-labelledby="ads-campaigns" className={cn(WA_CARD, "min-w-0 overflow-hidden")}>
      <CardTitle
        id="ads-campaigns"
        icon={Megaphone}
        title={`Campaigns · ${formatCount(data.campaigns.active)} active`}
        action={<SeeAll to={FACEBOOK_PATHS.CAMPAIGNS} label="All campaigns" />}
      />
      {rows.length === 0 ? (
        <p className={cn("px-5 py-10 text-center text-sm", MUTED)}>No campaigns on this ad account yet.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead className={WA_THEAD}>
              <tr>
                <th scope="col" className="px-5 py-2.5 font-medium">Campaign</th>
                <th scope="col" className="px-3 py-2.5 font-medium">Status</th>
                <th scope="col" className="w-48 px-3 py-2.5 font-medium">Budget</th>
                <th scope="col" className="px-3 py-2.5 text-right font-medium">Spend</th>
                <th scope="col" className="px-3 py-2.5 text-right font-medium">Results</th>
                <th scope="col" className="px-5 py-2.5 text-right font-medium">Cost per lead</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--ky-border)]">
              {rows.map((row) => (
                <tr key={row.id}>
                  <td className="max-w-[260px] px-5 py-4">
                    <p className="truncate font-medium text-[var(--ky-text)]">{row.name}</p>
                    <p className={cn("text-xs", MUTED)}>{row.objective}</p>
                  </td>
                  <td className="px-3 py-4">
                    <DeliveryPill status={row.status} />
                  </td>
                  <td className="px-3 py-4">
                    <BudgetBar budget={row.budget} currency={currency} compact />
                  </td>
                  <td className="px-3 py-4 text-right tabular-nums text-[var(--ky-text)]">{formatMoney(row.spend, currency)}</td>
                  <td className="px-3 py-4 text-right tabular-nums text-[var(--ky-text)]">{formatCount(row.results)}</td>
                  <td className="px-5 py-4 text-right tabular-nums text-[var(--ky-text)]">{row.leads ? formatMoney(row.costPerLead, currency) : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function AccountNotices({ data }: { data: TAdsOverview }) {
  const { account } = data;
  const cap = account.spendCapLeft;
  return (
    <>
      {account.status.health !== "active" && (
        <FacebookNotice tone="danger">
          {account.name || "This ad account"} is {account.status.label.toLowerCase()}
          {account.disableReason ? ` (${account.disableReason})` : ""}. Ads may not run until it's fixed.{" "}
          <Link to={FACEBOOK_PATHS.AD_ACCOUNT} className="font-medium underline underline-offset-2">
            See the ad account
          </Link>
        </FacebookNotice>
      )}
      {cap && cap.percentLeft <= 20 && (
        <FacebookNotice>
          {cap.left <= 0 ? "The spending limit is reached, so ads have stopped." : `Only ${formatMoney(cap.left, account.currency)} is left under the spending limit.`}{" "}
          <Link to={FACEBOOK_PATHS.AD_ACCOUNT} className="font-medium underline underline-offset-2">
            Change the limit
          </Link>
        </FacebookNotice>
      )}
      {data.campaigns.needsAttention > 0 && (
        <FacebookNotice>
          {data.campaigns.needsAttention === 1 ? "1 campaign needs" : `${data.campaigns.needsAttention} campaigns need`} attention (rejected or with issues).{" "}
          <Link to={FACEBOOK_PATHS.CAMPAIGNS} className="font-medium underline underline-offset-2">
            Review campaigns
          </Link>
        </FacebookNotice>
      )}
    </>
  );
}

function OverviewBody() {
  const accountId = useAuthStore((state) => state.accountId);
  const version = useMetaAdsStore((state) => state.version);
  const [period, setPeriod] = useState<TPeriod>(30);
  const [data, setData] = useState<TAdsOverview | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!accountId) return;
    setLoading(true);
    setError(null);
    try {
      setData(await metaAdsApi.overview(String(accountId), period));
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [accountId, period]);

  useEffect(() => {
    void load();
  }, [load, version]);

  const header = (
    <WhatsAppPageHeader
      eyebrow="Facebook · Ads"
      icon={Gauge}
      title="Ads overview"
      description="Spend, results and money left on your Meta ad account, live from Meta."
      actions={
        <>
          <AdAccountPicker />
          <PeriodPicker value={period} onChange={setPeriod} />
          <RefreshButton onClick={() => void load()} loading={loading} />
          <CreateAdButton />
        </>
      }
    />
  );

  if (loading && !data) {
    return (
      <>
        {header}
        <div className="space-y-5" aria-hidden>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-[118px] rounded-2xl" />
            ))}
          </div>
          <Skeleton className="h-72 rounded-2xl" />
        </div>
      </>
    );
  }

  if (error && !data) {
    return (
      <>
        {header}
        {needsReconnect(error) ? (
          <div className="space-y-4">
            <FacebookNotice>{(error as ApiError).message}</FacebookNotice>
            <ReconnectButton />
          </div>
        ) : (
          <FacebookError message={(error as ApiError)?.message || "The ads overview couldn't be loaded."} onRetry={() => void load()} />
        )}
      </>
    );
  }

  if (!data) return header;
  const { account, totals, change } = data;
  const cap = account.spendCapLeft;

  return (
    <>
      {header}
      <div className={cn("space-y-5 transition-opacity", loading && "opacity-60")}>
        <AccountNotices data={data} />

        <div className="grid grid-cols-1 gap-4 [&>*]:min-w-0 sm:grid-cols-2 xl:grid-cols-4">
          <Tile icon={Coins} label={`Spend · ${data.period} days`} value={formatMoney(totals.spend, account.currency)} foot={<Change value={change.spend} />} />
          <Tile
            icon={UserPlus}
            label="Leads from ads"
            value={formatCount(totals.leads)}
            foot={
              <span className={cn("text-xs", MUTED)}>
                {totals.costPerLead != null ? `${formatMoney(totals.costPerLead, account.currency)} per lead` : "No leads in this period"}
              </span>
            }
          />
          <Tile
            icon={MousePointerClick}
            label="Clicks"
            value={formatCount(totals.clicks)}
            foot={
              <span className={cn("text-xs", MUTED)}>
                {formatPercent(totals.ctr, 2)} click rate · {formatMoney(totals.cpc, account.currency)} per click
              </span>
            }
          />
          <Tile
            icon={Wallet}
            label={cap ? "Left under spending limit" : "Spent all time"}
            value={cap ? formatMoney(cap.left, account.currency) : formatMoney(account.amountSpent, account.currency)}
            tone={cap && cap.percentLeft <= 20 ? "warning" : undefined}
            foot={
              <span className={cn("truncate text-xs", MUTED)}>
                {cap ? `${formatPercent(cap.percentLeft)} of ${formatMoney(cap.cap, account.currency)}` : "No spending limit set"}
              </span>
            }
          />
        </div>

        <div className="grid grid-cols-1 gap-4 [&>*]:min-w-0 lg:grid-cols-5">
          <SpendChart data={data} />
          <AlertsCard data={data} />
        </div>

        <CampaignsCard data={data} />

        <p className={cn("text-xs", MUTED)}>
          {account.name} · {account.currency} · days in {account.timezoneName || "the ad account's time zone"}. Reach {formatCount(totals.reach)} · impressions{" "}
          {formatCount(totals.impressions)} · {formatMoney(totals.cpm, account.currency)} per 1,000 impressions.
        </p>
      </div>
    </>
  );
}

export default function AdsOverviewPage() {
  return (
    <div className="w-full">
      <AdsGate header={<WhatsAppPageHeader eyebrow="Facebook · Ads" icon={Gauge} title="Ads overview" description="Spend, results and money left on your Meta ad account, live from Meta." />}>
        {() => <OverviewBody />}
      </AdsGate>
    </div>
  );
}
