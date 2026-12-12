import { Bot, CalendarClock, ChartSpline, Filter, Instagram, MessageCircle, MessagesSquare, Share2, type LucideIcon } from "lucide-react";
import { useMemo } from "react";
import { Link } from "react-router-dom";
import { Area, AreaChart, CartesianGrid, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { cn } from "@/lib/utils";

import type { DashboardHome } from "../dashboard-home.service";
import { DAYS, MUTED, blockLabel, busiestCell, formatCount, formatPercent, shortDay } from "../dashboard-home.utils";
import { ChartCard, ChartEmpty } from "./chart-card";

type Props = { data: DashboardHome; dimmed?: boolean; compareLabel: string; className?: string };

const BRAND = "var(--ky-brand-solid)";

/* ---------------------------------------------------------------- Leads over time */

type Point = { date: string; current: number; previous: number; previousDate?: string };

function OverTimeTooltip({ active, payload }: { active?: boolean; payload?: { payload: Point }[] }) {
  const point = payload?.[0]?.payload;
  if (!active || !point) return null;
  return (
    <div className="rounded-lg border border-[var(--ky-border)] bg-[var(--ky-bg-surface-raised)] px-3 py-2 text-xs shadow-[var(--ky-shadow-md)]">
      <p className="font-medium text-[var(--ky-text)]">{shortDay(point.date)}</p>
      <p className="mt-1 flex items-center gap-2 text-[var(--ky-text)]">
        <span className="size-2 rounded-full bg-[var(--ky-brand-solid)]" aria-hidden /> {formatCount(point.current)} leads
      </p>
      {point.previousDate && (
        <p className={cn("mt-0.5 flex items-center gap-2", MUTED)}>
          <span className="h-0.5 w-2 bg-[var(--ky-text-secondary)]" aria-hidden /> {formatCount(point.previous)} on {shortDay(point.previousDate)}
        </p>
      )}
    </div>
  );
}

export function LeadsOverTimeCard({ data, dimmed, compareLabel, className }: Props) {
  const points = useMemo<Point[]>(
    () =>
      data.leadsOverTime.current.map((day, i) => ({
        date: day.date,
        current: day.count,
        previous: data.leadsOverTime.previous[i]?.count ?? 0,
        previousDate: data.leadsOverTime.previous[i]?.date,
      })),
    [data.leadsOverTime],
  );
  const total = data.kpis.totalLeads.value ?? 0;
  const hasData = points.some((p) => p.current || p.previous);
  const single = points.length <= 1;

  return (
    <ChartCard
      title="Leads over time"
      icon={ChartSpline}
      dimmed={dimmed}
      className={className}
      headline={<p className="text-2xl font-semibold tabular-nums text-[var(--ky-text)]">{formatCount(total)}</p>}
      hint={single ? (data.range === "custom" ? "That day, against the day before" : "Today so far, against the same time yesterday") : `Each day, against the ${compareLabel.replace(/^vs /, "")}`}
    >
      {!hasData ? (
        <ChartEmpty icon={ChartSpline} text="No leads in this period yet." />
      ) : single ? (
        <div className="flex h-48 items-end gap-6 px-2">
          {[
            { label: data.range === "custom" ? shortDay(points[0].date) : "Today", value: points[0].current, brand: true },
            { label: data.range === "custom" ? "Day before" : "Yesterday", value: points[0].previous, brand: false },
          ].map((bar) => {
            const max = Math.max(points[0].current, points[0].previous, 1);
            return (
              <div key={bar.label} className="flex flex-1 flex-col items-center gap-2">
                <span className="text-sm font-medium tabular-nums text-[var(--ky-text)]">{formatCount(bar.value)}</span>
                <div
                  className={cn("w-full max-w-16 rounded-t-md", bar.brand ? "bg-[var(--ky-brand-solid)]" : "bg-[var(--ky-border-strong)]")}
                  style={{ height: `${Math.max(4, (bar.value / max) * 130)}px` }}
                />
                <span className={cn("text-xs", MUTED)}>{bar.label}</span>
              </div>
            );
          })}
        </div>
      ) : (
        <>
          <div className="min-h-52 flex-1" role="img" aria-label={`Leads per day: ${formatCount(total)} in total`}>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={points} margin={{ top: 4, right: 4, bottom: 0, left: -24 }}>
                <defs>
                  <linearGradient id="ky-leads-fill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={BRAND} stopOpacity={0.22} />
                    <stop offset="100%" stopColor={BRAND} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke="var(--ky-border)" strokeDasharray="3 3" />
                <XAxis
                  dataKey="date"
                  tickFormatter={shortDay}
                  tick={{ fontSize: 11, fill: "var(--ky-text-secondary)" }}
                  tickLine={false}
                  axisLine={false}
                  minTickGap={24}
                />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "var(--ky-text-secondary)" }} tickLine={false} axisLine={false} width={48} />
                <Tooltip content={<OverTimeTooltip />} cursor={{ stroke: "var(--ky-border-strong)" }} />
                <Line type="monotone" dataKey="previous" stroke="var(--ky-text-secondary)" strokeWidth={1.5} strokeDasharray="4 4" dot={false} activeDot={false} isAnimationActive={false} />
                <Area type="monotone" dataKey="current" stroke={BRAND} strokeWidth={2} fill="url(#ky-leads-fill)" activeDot={{ r: 4, strokeWidth: 2, stroke: "var(--ky-bg-surface)" }} isAnimationActive={false} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <ul className={cn("mt-3 flex flex-wrap gap-4 text-xs", MUTED)} aria-label="Legend">
            <li className="flex items-center gap-1.5">
              <span className="h-0.5 w-4 rounded bg-[var(--ky-brand-solid)]" aria-hidden /> This period
            </li>
            <li className="flex items-center gap-1.5">
              <span className="w-4 border-t-[1.5px] border-dashed border-[var(--ky-text-secondary)]" aria-hidden /> Previous period
            </li>
          </ul>
        </>
      )}
    </ChartCard>
  );
}

/* ---------------------------------------------------------------- Leads by source */

export function LeadsBySourceCard({ data, dimmed }: Props) {
  const rows = data.leadsBySource;
  const max = Math.max(1, ...rows.map((r) => r.count));
  const total = rows.reduce((sum, r) => sum + r.count, 0);
  return (
    <ChartCard title="Leads by source" icon={Share2} dimmed={dimmed} hint={total ? `${formatCount(total)} leads from ${rows.length} ${rows.length === 1 ? "source" : "sources"}` : undefined}>
      {!rows.length ? (
        <ChartEmpty icon={Share2} text="Sources show up once leads come in." />
      ) : (
        <ul className="space-y-3.5">
          {rows.map((row) => {
            const share = (row.count / total) * 100;
            const won = row.won ?? 0;
            return (
              <li key={row.key} className="grid grid-cols-[minmax(0,7.5rem)_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 text-sm" title={`${row.label}: ${formatCount(row.count)} leads, ${formatCount(won)} won`}>
                <span className="truncate text-[var(--ky-text)]">{row.label}</span>
                <span className="h-2 overflow-hidden rounded-full bg-[var(--ky-bg-surface-sunken)]">
                  <span className="block h-full rounded-full bg-[var(--ky-brand-solid)]" style={{ width: `${Math.max(2, (row.count / max) * 100)}%` }} />
                </span>
                <span className="text-right font-medium tabular-nums text-[var(--ky-text)]">{formatCount(row.count)}</span>
                <span className={cn("col-span-3 flex justify-between gap-3 text-xs tabular-nums sm:col-start-2 sm:col-end-4", MUTED)}>
                  <span>{formatPercent(share)} of leads</span>
                  <span>
                    {formatCount(won)} won{row.count ? ` · ${formatPercent((won / row.count) * 100)}` : ""}
                  </span>
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </ChartCard>
  );
}

/* ---------------------------------------------------------------- Lead funnel */

export function LeadFunnelCard({ data, dimmed }: Props) {
  const steps = data.funnel;
  const top = steps[0]?.count ?? 0;
  return (
    <ChartCard
      title="Lead funnel"
      icon={Filter}
      dimmed={dimmed}
      hint={top ? "Leads at or past each stage, from this period" : undefined}
    >
      {!top ? (
        <ChartEmpty icon={Filter} text="The funnel fills in as leads move through your stages." />
      ) : (
        <ol className="space-y-2.5">
          {steps.map((step, i) => (
            <li key={step.key} className="grid grid-cols-[minmax(0,7.5rem)_minmax(0,1fr)_auto] items-center gap-3 text-sm">
              <span className="truncate text-[var(--ky-text)]">{step.label}</span>
              <span className="flex h-6 justify-center">
                <span
                  className="block h-full rounded-md bg-[var(--ky-brand-solid)]"
                  style={{
                    width: `${Math.max(3, step.share)}%`,
                    // Later stages a little lighter, so the steps read as a sequence.
                    opacity: 1 - Math.min(0.55, i * 0.12),
                  }}
                  title={`${step.label}: ${formatCount(step.count)} (${formatPercent(step.share)} of all)`}
                />
              </span>
              <span className="w-24 text-right tabular-nums">
                <span className="font-medium text-[var(--ky-text)]">{formatCount(step.count)}</span>
                {step.dropFromPrevious != null && step.dropFromPrevious < 0 && (
                  <span className={cn("ml-1.5 text-xs", MUTED)}>{formatPercent(step.dropFromPrevious)}</span>
                )}
              </span>
            </li>
          ))}
        </ol>
      )}
    </ChartCard>
  );
}

/* ---------------------------------------------------------------- Busiest hours */

/** Sequential ramp from the card surface to the brand colour; works in light and dark. */
const heat = (count: number, max: number) => {
  if (!count) return "var(--ky-bg-surface-sunken)";
  const step = Math.ceil((count / max) * 5); // 1–5
  return `color-mix(in oklab, var(--ky-brand-solid) ${[0, 22, 40, 58, 78, 100][step]}%, var(--ky-bg-surface))`;
};

export function BusiestHoursCard({ data, dimmed }: Props) {
  const { grid, total } = data.busiestHours;
  const max = Math.max(1, ...grid.flat());
  const best = busiestCell(grid);
  return (
    <ChartCard
      title="Busiest hours"
      icon={CalendarClock}
      dimmed={dimmed}
      hint={best ? `Most customer messages: ${DAYS[best.day]} ${blockLabel(best.block)}` : undefined}
    >
      {!total ? (
        <ChartEmpty icon={CalendarClock} text="Shows when customers message you most, once chats come in." />
      ) : (
        <div>
          <div className="overflow-x-auto">
            {/* CSS grid (not a table) so every cell keeps a 3px gap at any width. */}
            <div role="table" aria-label="Customer messages by day and time of day" className="grid min-w-[300px] grid-cols-[2.25rem_repeat(12,minmax(0,1fr))] gap-[3px] text-[11px]">
              <div role="row" className="contents">
                <span role="columnheader" />
                {Array.from({ length: 12 }, (_, b) => (
                  <span key={b} role="columnheader" className={cn("whitespace-nowrap", MUTED)}>
                    {b % 3 === 0 ? blockLabel(b).split("–")[0].replace(" ", "") : <span className="sr-only">{blockLabel(b)}</span>}
                  </span>
                ))}
              </div>
              {grid.map((row, day) => (
                <div role="row" key={DAYS[day]} className="contents">
                  <span role="rowheader" className={cn("self-center", MUTED)}>
                    {DAYS[day]}
                  </span>
                  {row.map((count, block) => (
                    <span
                      key={block}
                      role="cell"
                      className="h-6 rounded-[4px]"
                      style={{ background: heat(count, max) }}
                      title={`${DAYS[day]} ${blockLabel(block)}: ${formatCount(count)} ${count === 1 ? "message" : "messages"}`}
                    >
                      <span className="sr-only">{`${DAYS[day]} ${blockLabel(block)}: ${formatCount(count)}`}</span>
                    </span>
                  ))}
                </div>
              ))}
            </div>
          </div>
          <div className={cn("mt-3 flex items-center justify-end gap-1.5 text-xs", MUTED)} aria-hidden>
            Fewer
            {[1, 2, 3, 4, 5].map((s) => (
              <span key={s} className="size-3 rounded-[3px]" style={{ background: heat(s, 5) }} />
            ))}
            More
          </div>
        </div>
      )}
    </ChartCard>
  );
}


/* ---------------------------------------------------------------- Chats by channel */

const CHANNELS: Record<string, { label: string; icon: LucideIcon; tone: string }> = {
  whatsapp: { label: "WhatsApp", icon: MessageCircle, tone: "text-emerald-500" },
  instagram: { label: "Instagram", icon: Instagram, tone: "text-pink-500" },
  chatbot: { label: "Website chat", icon: Bot, tone: "text-sky-500" },
  messenger: { label: "Messenger", icon: MessagesSquare, tone: "text-blue-500" },
  telegram: { label: "Telegram", icon: MessagesSquare, tone: "text-sky-400" },
  email: { label: "Email", icon: MessagesSquare, tone: "text-violet-500" },
};

/** Open / unread / new chats per channel: where the team's attention is needed. */
export function ChannelsCard({ data, dimmed, className, inboxFor }: Props & { inboxFor?: ((platform: string) => string) | null }) {
  const rows = data.channels ?? [];
  const open = rows.reduce((sum, r) => sum + r.open, 0);
  const started = rows.reduce((sum, r) => sum + r.started, 0);
  return (
    <ChartCard
      title="Chats by channel"
      icon={MessagesSquare}
      dimmed={dimmed}
      className={className}
      hint={rows.length ? `${formatCount(open)} open now · ${formatCount(started)} started in this period` : undefined}
    >
      {!rows.length ? (
        <ChartEmpty icon={MessagesSquare} text="Connect WhatsApp, Instagram or the website chat to see conversations here." />
      ) : (
        <ul className="grid gap-3">
          {rows.map((row) => {
            const meta = CHANNELS[row.platform] ?? { label: row.platform, icon: MessagesSquare, tone: "text-[var(--ky-text-secondary)]" };
            const body = (
              <>
                <span className="flex items-center gap-2.5">
                  <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-[var(--ky-bg-surface-sunken)]">
                    <meta.icon className={cn("size-4", meta.tone)} aria-hidden />
                  </span>
                  <span className="truncate text-sm font-medium text-[var(--ky-text)]">{meta.label}</span>
                </span>
                <span className="grid grid-cols-3 gap-2 text-right tabular-nums">
                  {[
                    { label: "Open", value: row.open },
                    { label: "Unread", value: row.unread },
                    { label: "New", value: row.started },
                  ].map((cell) => (
                    <span key={cell.label} className="min-w-12">
                      <span className="block text-sm font-semibold text-[var(--ky-text)]">{formatCount(cell.value)}</span>
                      <span className={cn("block text-[11px]", MUTED)}>{cell.label}</span>
                    </span>
                  ))}
                </span>
              </>
            );
            const cls = "flex items-center justify-between gap-3 rounded-xl border border-[var(--ky-border)] px-3 py-2.5";
            const to = inboxFor?.(row.platform);
            return (
              <li key={row.platform}>
                {to ? (
                  <Link to={to} className={cn(cls, "outline-none transition-colors hover:bg-[var(--ky-bg-surface-sunken)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]")}>
                    {body}
                  </Link>
                ) : (
                  <div className={cls}>{body}</div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </ChartCard>
  );
}
