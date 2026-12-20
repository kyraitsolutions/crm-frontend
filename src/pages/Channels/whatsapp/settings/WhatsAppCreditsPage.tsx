import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  CircleDollarSign,
  ExternalLink,
  Gift,
  Globe,
  History,
  Info,
  Layers,
  Minus,
  Plus,
  ReceiptText,
  RefreshCw,
  Scale,
  Send,
  Trash2,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { format } from "date-fns";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { KyraButton } from "@/components/kyra/kyra-button";
import { CountryFlag } from "@/components/kyra/kyra-phone-field";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { ChartCard, ChartEmpty } from "@/pages/Dashboard/home/components/chart-card";
import { formatCount, shortDay } from "@/pages/Dashboard/home/dashboard-home.utils";
import { hasPermission, PERMISSIONS } from "@/rbac";
import { ToastMessageService } from "@/services";
import { useAuthStore } from "@/stores";
import { useAccountAccessStore } from "@/stores/account-access.store";
import { timeAgo } from "@/utils/date.utils";
import { countryName } from "@/utils/phone.utils";

import { WhatsAppCreditEntryDialog } from "./WhatsAppCreditEntryDialog";
import { WA_BUTTON, WA_CARD, WA_THEAD, WhatsAppPageHeader } from "./WhatsAppPageHeader";
import { whatsappCreditsApi, type TCreditEntry, type TCreditPeriod, type TNewCreditEntry, type TWhatsAppCredits } from "./whatsapp-credits.api";

// Settings › WhatsApp › Credits & spend: what's left of the WhatsApp balance with Meta, how fast
// it's going, and where it goes (category, country, day). Spend is Meta's own figure; "left" is
// worked out from the top-ups and Billing Hub balances recorded here (Meta has no balance API).

const MUTED = "text-[var(--ky-text-secondary)]";
const PERIODS: TCreditPeriod[] = [7, 30, 90];
const toast = new ToastMessageService();

/** Chart series in a fixed order (never by rank); everything else folds into "Other". */
const SERIES = [
  { key: "MARKETING", label: "Marketing", color: "var(--ky-viz-1)" },
  { key: "UTILITY", label: "Utility", color: "var(--ky-viz-2)" },
  { key: "AUTHENTICATION", label: "Authentication", color: "var(--ky-viz-3)" },
  { key: "SERVICE", label: "Service", color: "var(--ky-viz-4)" },
  { key: "OTHER", label: "Other", color: "var(--ky-viz-other)" },
] as const;
const MAIN_KEYS = new Set<string>(SERIES.slice(0, 4).map((s) => s.key));
const seriesOf = (key: string) => SERIES.find((s) => s.key === key) ?? SERIES[4];

const CATEGORY_HINT: Record<string, string> = {
  MARKETING: "Offers, announcements, campaigns",
  MARKETING_LITE: "Marketing sent at a capped price",
  UTILITY: "Order updates, reminders, alerts",
  AUTHENTICATION: "Sign-in and verification codes",
  AUTHENTICATION_INTERNATIONAL: "Codes to numbers in other countries",
  SERVICE: "Replies to customers who wrote first",
  REFERRAL_CONVERSION: "Chats started from Click-to-WhatsApp ads",
};

export const formatMoney = (value: number | null | undefined, currency: string, precise = false) => {
  if (value == null) return "—";
  try {
    return new Intl.NumberFormat(undefined, {
      style: "currency",
      currency,
      minimumFractionDigits: precise ? 2 : value % 1 === 0 && Math.abs(value) >= 1000 ? 0 : 2,
      maximumFractionDigits: precise ? 4 : 2,
    }).format(value);
  } catch {
    return `${currency} ${value.toFixed(2)}`;
  }
};

function Change({ value, lowerIsBetter }: { value: number | null | undefined; lowerIsBetter?: boolean }) {
  if (value === undefined) return null;
  if (value === null) return <span className={cn("text-xs", MUTED)}>New this period</span>;
  const flat = Math.abs(value) < 0.05;
  const good = flat ? null : lowerIsBetter ? value < 0 : value > 0;
  const Icon = flat ? Minus : value > 0 ? ArrowUpRight : ArrowDownRight;
  return (
    <span className="inline-flex items-center gap-1.5 text-xs">
      <span
        className={cn(
          "inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 font-semibold",
          good == null
            ? "bg-[var(--ky-bg-surface-sunken)] text-[var(--ky-text-secondary)]"
            : good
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

function Tile({ icon: Icon, label, value, foot, hint }: { icon: LucideIcon; label: string; value: string; foot?: ReactNode; hint?: string }) {
  return (
    <div className={cn(WA_CARD, "flex min-w-0 flex-col gap-2 p-4 sm:p-5")}>
      <p className={cn("flex items-center gap-2 text-[13px] font-medium", MUTED)}>
        <Icon className="size-4" aria-hidden /> {label}
      </p>
      <p className="truncate text-2xl font-semibold tabular-nums leading-8 text-[var(--ky-text)]">{value}</p>
      {foot}
      {hint && <p className={cn("text-xs", MUTED)}>{hint}</p>}
    </div>
  );
}

const STATUS = {
  ok: { label: "Healthy", className: "bg-[var(--ky-success-bg)] text-[var(--ky-success)]", bar: "bg-[var(--ky-success)]" },
  low: { label: "Running low", className: "bg-[var(--ky-warning-bg)] text-[var(--ky-warning)]", bar: "bg-[var(--ky-warning)]" },
  empty: { label: "Out of balance", className: "bg-[var(--ky-danger-bg,var(--ky-warning-bg))] text-[var(--ky-danger)]", bar: "bg-[var(--ky-danger)]" },
  unknown: { label: "Can't check now", className: "bg-[var(--ky-bg-surface-sunken)] text-[var(--ky-text-secondary)]", bar: "bg-[var(--ky-border-strong)]" },
} as const;

function BalanceCard({ data, canEdit, onRecord }: { data: TWhatsAppCredits; canEdit: boolean; onRecord: (kind: TNewCreditEntry["kind"]) => void }) {
  const b = data.balance;
  const money = (v: number | null | undefined) => formatMoney(v, data.currency);

  if (!b) {
    return (
      <section aria-labelledby="wa-balance" className={cn(WA_CARD, "flex flex-col p-5 lg:col-span-1")}>
        <h2 id="wa-balance" className="flex items-center gap-2 text-[15px] font-semibold text-[var(--ky-text)]">
          <Wallet className={cn("size-4", MUTED)} aria-hidden /> Balance left
        </h2>
        <p className={cn("mt-3 text-sm leading-6", MUTED)}>
          Meta doesn't share your WhatsApp balance with apps, so Kyra works it out. Copy your balance from Meta's Billing Hub once, then record each top-up. Kyra takes Meta's spend off it as you send.
        </p>
        <div className="mt-auto flex flex-wrap gap-2 pt-5">
          {canEdit && (
            <KyraButton size="sm" onClick={() => onRecord("balance")}>
              <Scale className="size-4" aria-hidden /> Enter balance
            </KyraButton>
          )}
          <a href={data.billingHubUrl} target="_blank" rel="noreferrer" className={WA_BUTTON}>
            <ExternalLink className="size-4" aria-hidden /> Open Billing Hub
          </a>
        </div>
      </section>
    );
  }

  const status = STATUS[b.status];
  const anchorText =
    b.anchor === "balance" ? `Billing Hub balance of ${money(b.opening)} on ${format(new Date(b.countedFrom), "d MMM")}` : `your first top-up on ${format(new Date(b.countedFrom), "d MMM yyyy")}`;

  return (
    <section aria-labelledby="wa-balance" className={cn(WA_CARD, "flex flex-col p-5 lg:col-span-1")}>
      <div className="flex items-start justify-between gap-3">
        <h2 id="wa-balance" className="flex items-center gap-2 text-[15px] font-semibold text-[var(--ky-text)]">
          <Wallet className={cn("size-4", MUTED)} aria-hidden /> Balance left
        </h2>
        <span className={cn("inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold", status.className)}>
          {b.status !== "ok" && <AlertTriangle className="size-3" aria-hidden />}
          {status.label}
        </span>
      </div>

      <p className="mt-3 text-[32px] font-semibold leading-10 tabular-nums text-[var(--ky-text)]" aria-live="polite">
        {b.left == null ? "—" : money(b.left)}
      </p>
      <p className={cn("text-sm", MUTED)}>
        {b.status === "unknown"
          ? "Meta's spend couldn't be checked, so the balance can't be worked out right now."
          : b.daysLeft != null
            ? `About ${b.daysLeft.toLocaleString()} ${b.daysLeft === 1 ? "day" : "days"} left at ${money(b.dailyAverage)} a day`
            : b.status === "empty"
              ? "Add money in Meta's Billing Hub to keep sending."
              : "No spend in the last 7 days."}
      </p>

      {b.remainingShare != null && (
        <div className="mt-4">
          <div
            className="h-2 overflow-hidden rounded-full bg-[var(--ky-bg-surface-sunken)]"
            role="progressbar"
            aria-label="Share of balance left"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={b.remainingShare}
          >
            <div className={cn("h-full rounded-full transition-[width]", status.bar)} style={{ width: `${b.remainingShare}%` }} />
          </div>
          <p className={cn("mt-1.5 text-xs", MUTED)}>{b.remainingShare.toLocaleString()}% left of what's been added</p>
        </div>
      )}

      <dl className="mt-4 divide-y divide-[var(--ky-border)] border-t border-[var(--ky-border)] text-sm">
        {b.anchor === "balance" && (
          <div className="flex justify-between gap-3 py-2.5">
            <dt className={MUTED}>Billing Hub balance</dt>
            <dd className="tabular-nums text-[var(--ky-text)]">{money(b.opening)}</dd>
          </div>
        )}
        <div className="flex justify-between gap-3 py-2.5">
          <dt className={MUTED}>{b.anchor === "balance" ? "Top-ups since" : "Top-ups"}</dt>
          <dd className="tabular-nums text-[var(--ky-text)]">+ {money(b.added)}</dd>
        </div>
        <div className="flex justify-between gap-3 py-2.5">
          <dt className={MUTED}>Spent since</dt>
          <dd className="tabular-nums text-[var(--ky-text)]">{b.spent == null ? "—" : `− ${money(b.spent)}`}</dd>
        </div>
        {b.lastTopUp && (
          <div className="flex justify-between gap-3 py-2.5">
            <dt className={cn("whitespace-nowrap", MUTED)}>Last top-up</dt>
            <dd className="text-right text-[var(--ky-text)]">
              <span className="tabular-nums">{money(b.lastTopUp.amount)}</span> <span className={MUTED}>· {timeAgo(b.lastTopUp.at)}</span>
            </dd>
          </div>
        )}
      </dl>

      <p className={cn("mt-3 flex items-start gap-1.5 text-xs leading-5", MUTED)}>
        <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
        <span>
          Counted from {anchorText}.{b.partial && " Meta keeps one year of spend, so older spend isn't included."} Meta's figures can trail by a few hours; update from Billing Hub any time to re-sync.
        </span>
      </p>

      {canEdit && (
        <div className="mt-auto flex flex-wrap gap-2 pt-4">
          <KyraButton size="sm" onClick={() => onRecord("topup")}>
            <Plus className="size-4" aria-hidden /> Add top-up
          </KyraButton>
          <KyraButton size="sm" variant="secondary" onClick={() => onRecord("balance")}>
            <Scale className="size-4" aria-hidden /> Update balance
          </KyraButton>
        </div>
      )}
    </section>
  );
}

type TDay = { date: string; cost: number } & Record<string, number | string>;

function SpendTooltip({ active, payload, currency, keys }: { active?: boolean; payload?: { payload: TDay }[]; currency: string; keys: string[] }) {
  const day = payload?.[0]?.payload;
  if (!active || !day) return null;
  return (
    <div className="min-w-44 rounded-lg border border-[var(--ky-border)] bg-[var(--ky-bg-surface-raised,var(--ky-bg-surface))] px-3 py-2 text-xs shadow-[var(--ky-shadow-md)]">
      <p className="flex justify-between gap-4 font-medium text-[var(--ky-text)]">
        <span>{shortDay(day.date)}</span>
        <span className="tabular-nums">{formatMoney(day.cost, currency)}</span>
      </p>
      {keys
        .filter((k) => Number(day[k]) > 0)
        .reverse()
        .map((k) => (
          <p key={k} className="mt-1 flex items-center justify-between gap-4 text-[var(--ky-text)]">
            <span className="flex items-center gap-2">
              <span className="size-2.5 rounded-sm" style={{ background: seriesOf(k).color }} aria-hidden /> {seriesOf(k).label}
            </span>
            <span className="tabular-nums">{formatMoney(Number(day[k]), currency)}</span>
          </p>
        ))}
    </div>
  );
}

function DailySpendCard({ data }: { data: TWhatsAppCredits }) {
  const spend = data.spend!;
  const { rows, keys } = useMemo(() => {
    const used = new Set<string>();
    const out: TDay[] = spend.daily.map((d) => {
      const row: TDay = { date: d.date, cost: d.cost };
      for (const [cat, cost] of Object.entries(d.byCategory)) {
        const key = MAIN_KEYS.has(cat) ? cat : "OTHER";
        row[key] = (Number(row[key]) || 0) + cost;
        if (cost) used.add(key);
      }
      return row;
    });
    return { rows: out, keys: SERIES.map((s) => s.key).filter((k) => used.has(k)) };
  }, [spend.daily]);
  const hasData = rows.some((r) => r.cost > 0);

  return (
    <ChartCard
      title="Spend per day"
      icon={BarChart3}
      className="lg:col-span-2"
      headline={<p className="text-2xl font-semibold tabular-nums text-[var(--ky-text)]">{formatMoney(spend.current.cost, data.currency)}</p>}
      hint={`What Meta charged over the last ${data.period.days} days, by message type`}
    >
      {!hasData ? (
        <ChartEmpty icon={BarChart3} text={data.meta.costAvailable ? "No charged WhatsApp messages in this period." : "Meta doesn't share costs for accounts on a partner's credit line."} />
      ) : (
        <>
          <div className="min-h-60 flex-1" role="img" aria-label={`Spend per day, ${formatMoney(spend.current.cost, data.currency)} in total. Exact figures by type are in the table.`}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={rows} margin={{ top: 4, right: 4, bottom: 0, left: 0 }} barCategoryGap="22%">
                <CartesianGrid vertical={false} stroke="var(--ky-border)" strokeDasharray="3 3" />
                <XAxis dataKey="date" tickFormatter={shortDay} tick={{ fontSize: 11, fill: "var(--ky-text-secondary)" }} tickLine={false} axisLine={false} minTickGap={24} />
                <YAxis
                  tickFormatter={(v: number) => formatMoney(v, data.currency).replace(/\.00$/, "")}
                  tick={{ fontSize: 11, fill: "var(--ky-text-secondary)" }}
                  tickLine={false}
                  axisLine={false}
                  width={64}
                />
                <Tooltip content={<SpendTooltip currency={data.currency} keys={keys} />} cursor={{ fill: "var(--ky-bg-surface-sunken)" }} />
                {keys.map((k) => (
                  // 1px surface stroke = the gap between stacked segments.
                  <Bar key={k} dataKey={k} stackId="spend" fill={seriesOf(k).color} stroke="var(--ky-bg-surface)" strokeWidth={1} isAnimationActive={false} maxBarSize={28} />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>
          <ul className={cn("mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-xs", MUTED)} aria-label="Legend">
            {keys.map((k) => (
              <li key={k} className="flex items-center gap-1.5">
                <span className="size-2.5 rounded-sm" style={{ background: seriesOf(k).color }} aria-hidden /> {seriesOf(k).label}
              </li>
            ))}
          </ul>
        </>
      )}
    </ChartCard>
  );
}

function CategoryCard({ data }: { data: TWhatsAppCredits }) {
  const rows = data.spend!.byCategory;
  return (
    <section aria-labelledby="wa-categories" className={cn(WA_CARD, "flex min-w-0 flex-col p-4 sm:p-5")}>
      <h2 id="wa-categories" className="flex items-center gap-2 text-[15px] font-semibold text-[var(--ky-text)]">
        <Layers className={cn("size-4", MUTED)} aria-hidden /> By message type
      </h2>
      <p className={cn("mt-1 text-xs", MUTED)}>Meta charges per delivered message; the price depends on its type and the customer's country.</p>
      {rows.length === 0 ? (
        <p className={cn("mt-6 text-sm", MUTED)}>No WhatsApp messages in this period.</p>
      ) : (
        <ul className="mt-3 divide-y divide-[var(--ky-border)]">
          {rows.map((r) => (
            <li key={r.key} className="py-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="flex items-center gap-2 text-sm font-medium text-[var(--ky-text)]">
                    <span className="size-2.5 shrink-0 rounded-sm" style={{ background: seriesOf(MAIN_KEYS.has(r.key) ? r.key : "OTHER").color }} aria-hidden />
                    {r.label}
                  </p>
                  {CATEGORY_HINT[r.key] && <p className={cn("mt-0.5 pl-[18px] text-xs", MUTED)}>{CATEGORY_HINT[r.key]}</p>}
                </div>
                <div className="shrink-0 text-right">
                  <p className="text-sm font-semibold tabular-nums text-[var(--ky-text)]">{formatMoney(r.cost, data.currency)}</p>
                  <p className={cn("text-xs tabular-nums", MUTED)}>{r.share.toLocaleString()}%</p>
                </div>
              </div>
              <p className={cn("mt-1 pl-[18px] text-xs tabular-nums", MUTED)}>
                {formatCount(r.chargedMessages)} charged
                {r.freeMessages > 0 && ` · ${formatCount(r.freeMessages)} free`}
                {r.avgCost != null && ` · ${formatMoney(r.avgCost, data.currency, true)} each`}
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function CountryCard({ data }: { data: TWhatsAppCredits }) {
  const rows = data.spend!.byCountry;
  const top = Math.max(...rows.map((r) => r.cost), 0);
  return (
    <section aria-labelledby="wa-countries" className={cn(WA_CARD, "min-w-0 p-4 sm:p-5")}>
      <h2 id="wa-countries" className="flex items-center gap-2 text-[15px] font-semibold text-[var(--ky-text)]">
        <Globe className={cn("size-4", MUTED)} aria-hidden /> By country
      </h2>
      {rows.length === 0 ? (
        <p className={cn("mt-4 text-sm", MUTED)}>No messages in this period.</p>
      ) : (
        <ul className="mt-3 space-y-3">
          {rows.map((r) => (
            <li key={r.country}>
              <div className="flex items-center justify-between gap-3 text-sm">
                <span className="flex min-w-0 items-center gap-2 text-[var(--ky-text)]">
                  {r.country.length === 2 ? <CountryFlag country={r.country} /> : <Globe className={cn("size-4", MUTED)} aria-hidden />}
                  <span className="truncate">{r.country === "OTHER" ? "Other countries" : countryName(r.country)}</span>
                </span>
                <span className="shrink-0 tabular-nums text-[var(--ky-text)]">{formatMoney(r.cost, data.currency)}</span>
              </div>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[var(--ky-bg-surface-sunken)]" aria-hidden>
                <div className="h-full rounded-full bg-[var(--ky-viz-1)]" style={{ width: `${top ? Math.max(2, (r.cost / top) * 100) : 0}%` }} />
              </div>
              <p className={cn("mt-1 text-xs tabular-nums", MUTED)}>{formatCount(r.messages)} messages</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function EntriesCard({ data, canEdit, onRecord, onDelete }: { data: TWhatsAppCredits; canEdit: boolean; onRecord: () => void; onDelete: (entry: TCreditEntry) => void }) {
  return (
    <section aria-labelledby="wa-entries" className={cn(WA_CARD, "min-w-0 overflow-hidden")}>
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 sm:px-5">
        <h2 id="wa-entries" className="flex items-center gap-2 text-[15px] font-semibold text-[var(--ky-text)]">
          <History className={cn("size-4", MUTED)} aria-hidden /> Top-ups and balance checks
        </h2>
        {canEdit && (
          <KyraButton size="sm" variant="secondary" onClick={onRecord}>
            <Plus className="size-4" aria-hidden /> Add
          </KyraButton>
        )}
      </div>
      {data.entries.length === 0 ? (
        <p className={cn("border-t border-[var(--ky-border)] px-5 py-8 text-center text-sm", MUTED)}>Nothing recorded yet. Top-ups and Billing Hub balances you add show here.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-sm">
            <thead className={WA_THEAD}>
              <tr>
                <th className="px-4 py-2.5 font-medium sm:px-5">Date</th>
                <th className="px-4 py-2.5 font-medium">Type</th>
                <th className="px-4 py-2.5 text-right font-medium">Amount</th>
                <th className="px-4 py-2.5 font-medium">Note</th>
                <th className="px-4 py-2.5 font-medium">Added by</th>
                {canEdit && <th className="w-12 px-4 py-2.5" aria-label="Actions" />}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--ky-border)]">
              {data.entries.map((e) => (
                <tr key={e.id}>
                  <td className="whitespace-nowrap px-4 py-3 text-[var(--ky-text)] sm:px-5">{format(new Date(e.at), "d MMM yyyy")}</td>
                  <td className="px-4 py-3">
                    <span
                      className={cn(
                        "inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium",
                        e.kind === "topup" ? "bg-[var(--ky-success-bg)] text-[var(--ky-success)]" : "bg-[var(--ky-bg-surface-sunken)] text-[var(--ky-text-secondary)]",
                      )}
                    >
                      {e.kind === "topup" ? <Plus className="size-3" aria-hidden /> : <Scale className="size-3" aria-hidden />}
                      {e.kind === "topup" ? "Top-up" : "Billing Hub balance"}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right font-medium tabular-nums text-[var(--ky-text)]">{formatMoney(e.amount, e.currency)}</td>
                  <td className={cn("max-w-56 truncate px-4 py-3", MUTED)} title={e.note || undefined}>
                    {e.note || "—"}
                  </td>
                  <td className={cn("whitespace-nowrap px-4 py-3", MUTED)}>{e.createdByName || "—"}</td>
                  {canEdit && (
                    <td className="px-4 py-2">
                      <KyraButton variant="ghost" size="icon-sm" aria-label={`Delete ${e.kind === "topup" ? "top-up" : "balance"} of ${formatMoney(e.amount, e.currency)} on ${format(new Date(e.at), "d MMM yyyy")}`} onClick={() => onDelete(e)}>
                        <Trash2 className="size-4" aria-hidden />
                      </KyraButton>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {data.entriesInOtherCurrency > 0 && (
        <p className={cn("border-t border-[var(--ky-border)] px-5 py-2.5 text-xs", MUTED)}>
          {data.entriesInOtherCurrency} {data.entriesInOtherCurrency === 1 ? "entry is" : "entries are"} in another currency and not counted in the balance.
        </p>
      )}
    </section>
  );
}

function CreditsSkeleton() {
  return (
    <div className="space-y-5" aria-busy="true" aria-label="Loading WhatsApp credits">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Skeleton className="h-80 rounded-2xl" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-2">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-32 rounded-2xl" />
          ))}
        </div>
      </div>
      <Skeleton className="h-80 rounded-2xl" />
    </div>
  );
}

export default function WhatsAppCreditsPage() {
  const accountId = useAuthStore((state) => state.accountId) as string | null;
  const permissions = useAccountAccessStore((state) => state.permissions);
  const canEdit = hasPermission(permissions ?? [], [PERMISSIONS.WHATSAPP.UPDATE, PERMISSIONS.INTEGRATIONS.UPDATE]);
  const [days, setDays] = useState<TCreditPeriod>(30);
  const [data, setData] = useState<TWhatsAppCredits | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [dialog, setDialog] = useState<TNewCreditEntry["kind"] | null>(null);
  const [deleting, setDeleting] = useState<TCreditEntry | null>(null);
  const [removing, setRemoving] = useState(false);

  const load = useCallback(
    async (refresh = false) => {
      if (!accountId) return;
      setLoading(true);
      setError(null);
      try {
        setData(await whatsappCreditsApi.fetchCredits(accountId, days, refresh));
      } catch (err) {
        setError((err as { message?: string })?.message || "Credits couldn't be loaded.");
      } finally {
        setLoading(false);
      }
    },
    [accountId, days],
  );

  useEffect(() => {
    void load();
  }, [load]);

  const refresh = async () => {
    setRefreshing(true);
    await load(true);
    setRefreshing(false);
  };

  const save = async (entry: TNewCreditEntry) => {
    if (!accountId) return;
    await whatsappCreditsApi.addEntry(accountId, entry);
    toast.success(entry.kind === "topup" ? "Top-up added" : "Balance updated");
    setDialog(null);
    await load();
  };

  const confirmDelete = async () => {
    if (!accountId || !deleting) return;
    setRemoving(true);
    try {
      await whatsappCreditsApi.removeEntry(accountId, deleting.id);
      toast.success("Entry deleted");
      setDeleting(null);
      await load();
    } catch (err) {
      toast.error((err as { message?: string })?.message || "Couldn't delete it. Try again.");
    } finally {
      setRemoving(false);
    }
  };

  const spend = data?.spend;

  return (
    <div className="w-full">
      <WhatsAppPageHeader
        icon={Wallet}
        title="Credits & spend"
        description="What's left of your WhatsApp balance with Meta, how fast it's going, and where it goes."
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
            <button
              type="button"
              onClick={() => void refresh()}
              disabled={refreshing || loading}
              className={WA_BUTTON}
              title={data?.meta.fetchedAt ? `Meta's figures fetched ${timeAgo(data.meta.fetchedAt)}` : undefined}
            >
              <RefreshCw className={cn("size-4", refreshing && "animate-spin")} aria-hidden /> {refreshing ? "Refreshing…" : "Refresh"}
            </button>
            <a href={data?.billingHubUrl ?? "https://business.facebook.com/billing_hub/accounts"} target="_blank" rel="noreferrer" className={WA_BUTTON}>
              <ExternalLink className="size-4" aria-hidden /> Billing Hub
            </a>
          </>
        }
      />

      {loading && !data ? (
        <CreditsSkeleton />
      ) : error && !data ? (
        <div className={cn(WA_CARD, "flex flex-col items-center gap-3 px-6 py-12 text-center")} role="alert">
          <AlertTriangle className="size-6 text-[var(--ky-warning)]" aria-hidden />
          <p className="text-sm font-medium text-[var(--ky-text)]">{error}</p>
          <button type="button" onClick={() => void load()} className={WA_BUTTON}>
            <RefreshCw className="size-4" aria-hidden /> Try again
          </button>
        </div>
      ) : data ? (
        <div className={cn("space-y-5 transition-opacity", loading && "opacity-60")}>
          {data.meta.error && (
            <p role="status" className="flex items-start gap-2 rounded-xl border border-[var(--ky-border)] bg-[var(--ky-warning-bg)] px-4 py-3 text-sm text-[var(--ky-warning)]">
              <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
              <span>Couldn't get spend from Meta: {data.meta.error}</span>
            </p>
          )}
          {data.balance?.status === "low" && (
            <p role="status" className="flex items-start gap-2 rounded-xl border border-[var(--ky-border)] bg-[var(--ky-warning-bg)] px-4 py-3 text-sm text-[var(--ky-warning)]">
              <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
              <span>
                Your WhatsApp balance runs out in about {data.balance.daysLeft} {data.balance.daysLeft === 1 ? "day" : "days"}. Top up in Billing Hub so campaigns and replies keep sending.
              </span>
            </p>
          )}
          {data.balance?.status === "empty" && (
            <p role="alert" className="flex items-start gap-2 rounded-xl border border-[var(--ky-border)] bg-[var(--ky-warning-bg)] px-4 py-3 text-sm text-[var(--ky-danger)]">
              <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
              <span>Your WhatsApp balance looks used up. Meta stops paid messages until you top up in Billing Hub.</span>
            </p>
          )}

          {/* Balance first (what's left), beside where it goes day by day. */}
          <div className="grid grid-cols-1 gap-4 [&>*]:min-w-0 lg:grid-cols-3">
            <BalanceCard data={data} canEdit={canEdit} onRecord={setDialog} />
            {spend ? (
              <DailySpendCard data={data} />
            ) : (
              <section className={cn(WA_CARD, "grid place-items-center p-6 text-center lg:col-span-2")}>
                <p className={cn("max-w-sm text-sm", MUTED)}>Spend per day shows here once Meta's figures can be read.</p>
              </section>
            )}
          </div>

          {!data.meta.costAvailable && (
            <p className={cn("flex items-start gap-2 rounded-xl border border-[var(--ky-border)] bg-[var(--ky-bg-surface)] px-4 py-3 text-sm", MUTED)}>
              <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
              This WhatsApp account is billed through a partner's credit line, so Meta shares message counts but not costs.
            </p>
          )}

          <div className="grid grid-cols-1 gap-4 [&>*]:min-w-0 sm:grid-cols-2 xl:grid-cols-4">
            <Tile icon={CircleDollarSign} label={`Spent · ${data.period.days} days`} value={formatMoney(spend?.current.cost, data.currency)} foot={spend ? <Change value={spend.costChange} lowerIsBetter /> : undefined} />
            <Tile icon={Send} label="Charged messages" value={formatCount(spend?.current.chargedMessages)} hint={spend ? `${formatCount(spend.previous.chargedMessages)} in the period before` : undefined} />
            <Tile icon={ReceiptText} label="Average per message" value={formatMoney(spend?.current.avgCostPerMessage, data.currency, true)} hint="Across all charged messages" />
            <Tile icon={Gift} label="Free messages" value={formatCount(spend?.current.freeMessages)} hint="Replies in open chats and chats from ads cost nothing" />
          </div>

          {spend && (
            <div className="grid grid-cols-1 gap-4 [&>*]:min-w-0 lg:grid-cols-2">
              <CategoryCard data={data} />
              <CountryCard data={data} />
            </div>
          )}

          <EntriesCard data={data} canEdit={canEdit} onRecord={() => setDialog("topup")} onDelete={setDeleting} />

          <p className={cn("text-xs", MUTED)}>
            Spend from Meta{data.meta.fetchedAt ? `, fetched ${timeAgo(data.meta.fetchedAt)}` : ""}. Amounts in {data.currency}. Taxes and Meta's invoices are in Billing Hub.
          </p>
        </div>
      ) : null}

      {data && (
        <WhatsAppCreditEntryDialog open={dialog !== null} initialKind={dialog ?? "topup"} currency={data.currency} billingHubUrl={data.billingHubUrl} onClose={() => setDialog(null)} onSave={save} />
      )}

      <Dialog open={!!deleting} onOpenChange={(next) => !next && !removing && setDeleting(null)}>
        <DialogContent className="rounded-2xl sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete this entry?</DialogTitle>
            <DialogDescription>
              {deleting && `${deleting.kind === "topup" ? "Top-up" : "Billing Hub balance"} of ${formatMoney(deleting.amount, deleting.currency)} on ${format(new Date(deleting.at), "d MMM yyyy")}. `}
              Balance left is worked out again without it.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-2">
            <KyraButton variant="secondary" onClick={() => setDeleting(null)} disabled={removing}>
              Cancel
            </KyraButton>
            <KyraButton variant="danger-solid" onClick={() => void confirmDelete()} loading={removing} loadingText="Deleting…">
              <Trash2 className="size-4" aria-hidden /> Delete
            </KyraButton>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
