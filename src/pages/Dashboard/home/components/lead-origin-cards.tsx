import { FileText, Globe2, MapPin, Megaphone, Monitor, Smartphone, Tablet, Waypoints, type LucideIcon } from "lucide-react";
import { useState, type ReactNode } from "react";

import { KyraSlidingTabs } from "@/components/kyra/kyra-sliding-tabs";
import { CHANNEL_HINTS, DEVICE_LABELS, channelLabel, placeOf, sourceName } from "@/lib/lead-origin";
import { cn } from "@/lib/utils";

import type { DashboardHome, LeadOrigins } from "../dashboard-home.service";
import { MUTED, formatCount, formatPercent } from "../dashboard-home.utils";
import { ChartCard, ChartEmpty } from "./chart-card";

// "Where leads come from" on the dashboard home: channels, places, pages, devices and
// campaigns for the selected period (API: leadOrigins). One series per list, so one brand
// colour, ranked longest first; every number is also written out.

type Props = { data: DashboardHome; dimmed?: boolean; className?: string };

const EMPTY: LeadOrigins = { total: 0, tracked: 0, channels: [], places: [], regions: [], countries: [], devices: [], pages: [], campaigns: [] };

function RankRow({ label, sub, badge, count, max, total, title }: { label: ReactNode; sub?: ReactNode; badge?: string; count: number; max: number; total: number; title: string }) {
  return (
    <li className="grid grid-cols-[minmax(0,min(9rem,40%))_minmax(0,1fr)_5.5rem] items-center gap-x-3 gap-y-0.5 text-sm" title={title}>
      <span className="flex min-w-0 items-center gap-1.5">
        <span className="truncate text-[var(--ky-text)]">{label}</span>
        {badge && <span className="shrink-0 rounded bg-[var(--ky-bg-surface-sunken)] px-1 text-[10px] font-semibold leading-4 text-[var(--ky-text-secondary)]">{badge}</span>}
      </span>
      <span className="h-2 overflow-hidden rounded-full bg-[var(--ky-bg-surface-sunken)]">
        <span className="block h-full rounded-full bg-[var(--ky-brand-solid)]" style={{ width: `${Math.max(2, (count / max) * 100)}%` }} />
      </span>
      <span className="whitespace-nowrap text-right tabular-nums">
        <span className="font-medium text-[var(--ky-text)]">{formatCount(count)}</span>
        <span className={cn("ml-1.5 text-xs", MUTED)}>{formatPercent(total ? (count / total) * 100 : 0)}</span>
      </span>
      {sub && <span className={cn("col-span-3 truncate text-xs", MUTED)}>{sub}</span>}
    </li>
  );
}

const trackedHint = (o: LeadOrigins) =>
  o.total ? `${formatCount(o.tracked)} of ${formatCount(o.total)} leads in this period have visitor details` : undefined;

/* ---------------------------------------------------------------- Channels */

export function LeadChannelsCard({ data, dimmed, className }: Props) {
  const o = data.leadOrigins ?? EMPTY;
  const rows = o.channels.slice(0, 8);
  const max = Math.max(1, ...rows.map((r) => r.count));
  const total = o.channels.reduce((sum, r) => sum + r.count, 0);
  return (
    <ChartCard title="Lead channels" icon={Waypoints} dimmed={dimmed} className={className} hint={trackedHint(o)}>
      {!rows.length ? (
        <ChartEmpty icon={Waypoints} text="Channels show up once leads come in." />
      ) : (
        <ul className="space-y-3.5">
          {rows.map((row) => (
            <RankRow
              key={row.key}
              label={channelLabel(row.key)}
              count={row.count}
              max={max}
              total={total}
              sub={row.won ? `${formatCount(row.won)} won · ${formatPercent((row.won / row.count) * 100)}` : undefined}
              title={`${channelLabel(row.key)}: ${formatCount(row.count)} leads, ${formatCount(row.won)} won. ${CHANNEL_HINTS[row.key] ?? ""}`.trim()}
            />
          ))}
        </ul>
      )}
    </ChartCard>
  );
}

/* ---------------------------------------------------------------- Locations */

type PlaceLevel = "city" | "region" | "country";
const LEVELS = [
  { value: "city", label: "City" },
  { value: "region", label: "State" },
  { value: "country", label: "Country" },
] as const;

export function LeadLocationsCard({ data, dimmed, className }: Props) {
  const o = data.leadOrigins ?? EMPTY;
  const [level, setLevel] = useState<PlaceLevel>("city");
  const rows =
    level === "city"
      ? o.places.map((p) => ({ key: `${p.city}|${p.region}|${p.country}`, label: p.city || p.region || p.country, sub: placeOf({ region: p.region, country: p.country }), code: p.countryCode, count: p.count }))
      : level === "region"
        ? o.regions.map((p) => ({ key: `${p.region}|${p.country}`, label: p.region, sub: p.country, code: p.countryCode, count: p.count }))
        : o.countries.map((p) => ({ key: p.country, label: p.country, sub: "", code: p.countryCode, count: p.count }));
  const max = Math.max(1, ...rows.map((r) => r.count));
  const located = o.countries.reduce((sum, r) => sum + r.count, 0);
  return (
    <ChartCard
      title="Lead locations"
      icon={MapPin}
      dimmed={dimmed}
      className={className}
      hint={located ? `From the visitor's IP address · ${formatCount(located)} leads with a location` : undefined}
      action={
        o.places.length > 0 && (
          <KyraSlidingTabs label="Group locations by" items={LEVELS} value={level} onChange={setLevel} itemClassName="h-7 px-2.5 text-xs" />
        )
      }
    >
      {!rows.length ? (
        <ChartEmpty icon={Globe2} text="Locations show up for new leads from your lead forms, chatbot and webhook." />
      ) : (
        <ul className="space-y-3.5">
          {rows.map((row) => (
            <RankRow
              key={row.key}
              label={row.label}
              badge={row.code || undefined}
              sub={row.sub || undefined}
              count={row.count}
              max={max}
              total={located}
              title={`${[row.label, row.sub].filter(Boolean).join(", ")}: ${formatCount(row.count)} leads`}
            />
          ))}
        </ul>
      )}
    </ChartCard>
  );
}

/* ---------------------------------------------------------------- Pages, devices, campaigns */

const DEVICE_ICONS: Record<string, LucideIcon> = { mobile: Smartphone, tablet: Tablet, desktop: Monitor };

function SubHeading({ icon: Icon, children }: { icon: LucideIcon; children: ReactNode }) {
  return (
    <h3 className={cn("mb-3 flex items-center gap-1.5 text-xs font-medium", MUTED)}>
      <Icon className="size-3.5" aria-hidden /> {children}
    </h3>
  );
}

export function LeadPagesCard({ data, dimmed, className }: Props) {
  const o = data.leadOrigins ?? EMPTY;
  const devicesTotal = o.devices.reduce((sum, d) => sum + d.count, 0);
  const pagesMax = Math.max(1, ...o.pages.map((p) => p.count));
  const pagesTotal = o.pages.reduce((sum, p) => sum + p.count, 0);
  const campaignsMax = Math.max(1, ...o.campaigns.map((c) => c.count));
  const campaignsTotal = o.campaigns.reduce((sum, c) => sum + c.count, 0);
  const empty = !devicesTotal && !o.pages.length && !o.campaigns.length;
  return (
    <ChartCard title="Pages, devices and campaigns" icon={FileText} dimmed={dimmed} className={className}>
      {empty ? (
        <ChartEmpty icon={FileText} text="The pages, devices and campaigns behind new website leads show up here." />
      ) : (
        <div className="space-y-6 @container">
          {devicesTotal > 0 && (
            <section aria-label="Devices">
              <SubHeading icon={Smartphone}>Devices</SubHeading>
              <ul className="grid grid-cols-3 gap-2">
                {(["mobile", "desktop", "tablet"] as const).map((key) => {
                  const count = o.devices.find((d) => d.key === key)?.count ?? 0;
                  const Icon = DEVICE_ICONS[key];
                  return (
                    <li key={key} className="rounded-xl border border-[var(--ky-border)] px-3 py-2.5" title={`${DEVICE_LABELS[key]}: ${formatCount(count)} leads`}>
                      <span className={cn("flex items-center gap-1.5 text-xs", MUTED)}>
                        <Icon className="size-3.5" aria-hidden /> {DEVICE_LABELS[key]}
                      </span>
                      <span className="mt-1 block text-lg font-semibold tabular-nums text-[var(--ky-text)]">{formatPercent((count / devicesTotal) * 100)}</span>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          {/* Pages and campaigns sit side by side when the card spans the row. */}
          <div className="grid gap-6 @2xl:grid-cols-2 @2xl:gap-8">
            {o.pages.length > 0 && (
              <section aria-label="Pages leads came from">
                <SubHeading icon={FileText}>Pages leads came from</SubHeading>
                <ul className="space-y-3.5">
                  {o.pages.map((page) => (
                    <RankRow
                      key={`${page.host}${page.path}`}
                      label={page.path === "/" ? "Home page" : page.path}
                      sub={page.host}
                      count={page.count}
                      max={pagesMax}
                      total={pagesTotal}
                      title={`${page.host}${page.path}: ${formatCount(page.count)} leads`}
                    />
                  ))}
                </ul>
              </section>
            )}

            {o.campaigns.length > 0 && (
              <section aria-label="Campaigns">
                <SubHeading icon={Megaphone}>Campaigns</SubHeading>
                <ul className="space-y-3.5">
                  {o.campaigns.map((c) => {
                    const via = [sourceName(c.source), (c.medium || "").replace(/[_-]+/g, " ")].filter(Boolean).join(" / ");
                    return (
                      <RankRow
                        key={`${c.campaign}|${c.source}|${c.medium}`}
                        label={c.campaign}
                        sub={via || undefined}
                        count={c.count}
                        max={campaignsMax}
                        total={campaignsTotal}
                        title={`${c.campaign}${via ? ` (${via})` : ""}: ${formatCount(c.count)} leads`}
                      />
                    );
                  })}
                </ul>
              </section>
            )}
          </div>
        </div>
      )}
    </ChartCard>
  );
}
