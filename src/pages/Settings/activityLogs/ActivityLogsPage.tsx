import { endOfDay, format, isToday, isYesterday, startOfDay } from "date-fns";
import { ChevronDown, History, Search, TriangleAlert, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import { KyraButton, KyraDateRangePicker, KyraFieldLabel, KyraSelectField, kyraInputClass } from "@/components/kyra";
import { Pagination } from "@/components/pagination";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/stores";
import { ActivityLogChanges } from "./components/Activitylogchanges";
import { ACTION_CONFIG } from "./config/action.config";
import { ENTITY_CONFIG } from "./config/entity.config";
import { useActivityLogStore } from "./store/activity-logs.store";
import type { ActivityLog } from "./types/activity-log.type";
import { getActionConfig, parseAction } from "./utils/action.utils";
import { getActivitySummary, hasDisplayableChanges } from "./utils/activity-logs.utils";
import { getActorConfig } from "./utils/actor.utils";
import { getEntityConfig } from "./utils/entity.utils";

// Settings › Data › Activity log: who did what in this workspace, newest first, grouped by day.
// Filters: search, record type, action, date range. Changed fields open under each entry.
// (The lead details timeline keeps its own ActivityLogItem.)

const CARD = "rounded-2xl border border-[var(--ky-border)] bg-[var(--ky-bg-surface)]";
const ALL = "all";

export type TActivityFilters = { search: string; entityType: string; action: string; from: string; to: string };
const EMPTY: TActivityFilters = { search: "", entityType: "", action: "", from: "", to: "" };

export const toQueryDates = ({ from, to }: Pick<TActivityFilters, "from" | "to">) =>
  from
    ? { startDate: startOfDay(new Date(`${from}T00:00:00`)).toISOString(), endDate: endOfDay(new Date(`${to || from}T00:00:00`)).toISOString() }
    : { startDate: "", endDate: "" };

export const dayLabel = (date: Date) => (isToday(date) ? "Today" : isYesterday(date) ? "Yesterday" : format(date, "EEE, d MMM yyyy"));

/** Kyra tones per action (the config's colours are light-mode only). */
const TONE: Record<string, string> = {
  created: "bg-[var(--ky-success-bg)] text-[var(--ky-success)]",
  restored: "bg-[var(--ky-success-bg)] text-[var(--ky-success)]",
  updated: "bg-[var(--ky-info-bg)] text-[var(--ky-info)]",
  status_changed: "bg-[var(--ky-info-bg)] text-[var(--ky-info)]",
  assigned: "bg-[var(--ky-info-bg)] text-[var(--ky-info)]",
  merged: "bg-[var(--ky-info-bg)] text-[var(--ky-info)]",
  deleted: "bg-[var(--ky-danger-bg)] text-[var(--ky-danger)]",
  unassigned: "bg-[var(--ky-warning-bg)] text-[var(--ky-warning)]",
  archived: "bg-[var(--ky-warning-bg)] text-[var(--ky-warning)]",
};
const NEUTRAL = "bg-[var(--ky-bg-surface-sunken)] text-[var(--ky-text-secondary)]";

function ActivityRow({ log }: { log: ActivityLog }) {
  const [open, setOpen] = useState(false);
  const { verb } = parseAction(log.action);
  const action = getActionConfig(verb);
  const entity = getEntityConfig(log.entityType);
  const actor = getActorConfig(log.actor?.type ?? "system");
  const Icon = action.icon;
  const EntityIcon = entity.icon;
  const changes = hasDisplayableChanges(log);
  const created = new Date(log.createdAt);

  return (
    <li className="flex gap-3 px-4 py-4 sm:px-5">
      <span aria-hidden className={cn("mt-0.5 grid size-9 shrink-0 place-items-center rounded-xl", TONE[verb] ?? NEUTRAL)}>
        {Icon && <Icon className="size-4" />}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
          <p className="min-w-0 flex-1 text-sm font-medium text-[var(--ky-text)]">{getActivitySummary(log)}</p>
          <time dateTime={log.createdAt} title={created.toLocaleString()} className="shrink-0 text-xs text-[var(--ky-text-secondary)] tabular-nums">
            {format(created, "h:mm a")}
          </time>
        </div>
        <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-[var(--ky-text-secondary)]">
          <span className="inline-flex items-center gap-1 rounded-md bg-[var(--ky-bg-surface-sunken)] px-1.5 py-0.5 font-medium text-[var(--ky-text)]">
            {EntityIcon && <EntityIcon className="size-3.5" aria-hidden />} {entity.label}
          </span>
          <span className={cn("rounded-md px-1.5 py-0.5 font-medium", TONE[verb] ?? NEUTRAL)}>{action.label}</span>
          <span>
            by <span className="font-medium text-[var(--ky-text)]">{log.actor?.name || actor.label}</span>
            {log.actor?.type && log.actor.type !== "user" && ` (${actor.label.toLowerCase()})`}
          </span>
          {changes && (
            <button
              type="button"
              onClick={() => setOpen((v) => !v)}
              aria-expanded={open}
              className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-medium text-[var(--ky-primary-text)] outline-none hover:bg-[var(--ky-primary-subtle)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]"
            >
              {open ? "Hide changes" : "View changes"}
              <ChevronDown className={cn("size-3.5 transition-transform", open && "rotate-180")} aria-hidden />
            </button>
          )}
        </div>
        {open && <ActivityLogChanges log={log} />}
      </div>
    </li>
  );
}

const ActivityLogsPage = () => {
  const { getLogs, logs, loading, pagination } = useActivityLogStore();
  const accountId = useAuthStore((state) => state.accountId);
  const [filters, setFilters] = useState<TActivityFilters>(EMPTY);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [failed, setFailed] = useState(false);
  const filtersRef = useRef(filters);
  filtersRef.current = filters;

  // Search waits for a pause in typing.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (search !== filtersRef.current.search) {
        setPage(1);
        setFilters({ ...filtersRef.current, search });
      }
    }, 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    if (!accountId) return;
    const dates = toQueryDates(filters);
    setFailed(false);
    getLogs(String(accountId), { page, limit: 20, search: filters.search, entityType: filters.entityType, action: filters.action, ...dates }).catch(() =>
      setFailed(true),
    );
  }, [accountId, filters, page, getLogs]);

  const change = (patch: Partial<TActivityFilters>) => {
    setPage(1);
    setFilters((f) => ({ ...f, ...patch }));
  };
  const hasFilters = Boolean(filters.search || filters.entityType || filters.action || filters.from);

  const days = useMemo(() => {
    const map = new Map<string, ActivityLog[]>();
    for (const log of logs) {
      const key = format(new Date(log.createdAt), "yyyy-MM-dd");
      map.set(key, [...(map.get(key) ?? []), log]);
    }
    return [...map.entries()];
  }, [logs]);

  const total = pagination?.totalDocs ?? logs.length;
  const entityOptions = useMemo(() => [{ value: ALL, label: "All records" }, ...Object.entries(ENTITY_CONFIG).map(([value, c]) => ({ value, label: c.label }))], []);
  const actionOptions = useMemo(() => [{ value: ALL, label: "All actions" }, ...Object.entries(ACTION_CONFIG).map(([value, c]) => ({ value, label: c.label }))], []);

  return (
    <div className="w-full pb-4">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ky-primary-text)]">Data</p>
      <h1 className="mt-1 text-xl font-semibold text-[var(--ky-text)]">
        Activity log
        {!loading && !failed && <span className="ml-2 text-sm font-normal text-[var(--ky-text-secondary)]">{total.toLocaleString()}</span>}
      </h1>
      <p className="mt-1 max-w-3xl text-sm text-[var(--ky-text-secondary)]">Who created, changed or deleted what in this workspace, newest first.</p>

      <div className={cn(CARD, "mt-5 @container p-3 sm:p-4")} role="search" aria-label="Filter activity">
        <div className="grid gap-3 @[18rem]:grid-cols-2 @3xl:grid-cols-[minmax(0,1fr)_11rem_11rem_auto_auto] @3xl:items-end">
          <div className="flex min-w-0 flex-col gap-1.5 @[18rem]:col-span-2 @3xl:col-span-1">
            <KyraFieldLabel htmlFor="activity-search" label="Search" />
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[var(--ky-text-secondary)]" aria-hidden />
              <input
                id="activity-search"
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by name, action or record"
                aria-label="Search activity"
                className={cn(kyraInputClass, "pl-9")}
              />
            </div>
          </div>
          <KyraSelectField
            id="activity-entity"
            label="Record"
            options={entityOptions}
            value={filters.entityType || ALL}
            onValueChange={(v) => change({ entityType: v === ALL ? "" : v })}
          />
          <KyraSelectField
            id="activity-action"
            label="Action"
            options={actionOptions}
            value={filters.action || ALL}
            onValueChange={(v) => change({ action: v === ALL ? "" : v })}
          />
          <div className="flex min-w-0 flex-col gap-1.5">
            {/* The picker names itself "Date" for screen readers. */}
            <span aria-hidden className="text-sm leading-5 font-medium text-[var(--ky-text)]">
              Date
            </span>
            <KyraDateRangePicker
              label="Date"
              allowClear
              align="end"
              triggerClassName="h-11"
              value={{ from: filters.from, to: filters.to }}
              onChange={(range) => change({ from: range.from || "", to: range.to || range.from || "" })}
            />
          </div>
          {hasFilters && (
            <KyraButton
              variant="ghost"
              onClick={() => {
                setSearch("");
                setPage(1);
                setFilters(EMPTY);
              }}
            >
              <X className="size-4" aria-hidden /> Clear
            </KyraButton>
          )}
        </div>
      </div>

      {loading && !logs.length ? (
        <ul className={cn(CARD, "mt-5 divide-y divide-[var(--ky-border)]")} aria-busy="true" aria-label="Loading activity">
          {[0, 1, 2, 3].map((i) => (
            <li key={i} className="flex items-center gap-3 px-4 py-4">
              <span className="size-9 animate-pulse rounded-xl bg-[var(--ky-bg-surface-sunken)]" />
              <span className="h-4 w-72 animate-pulse rounded-md bg-[var(--ky-bg-surface-sunken)]" />
            </li>
          ))}
        </ul>
      ) : failed ? (
        <div role="alert" className={cn(CARD, "mt-5 flex flex-col items-center px-6 py-12 text-center")}>
          <span className="grid size-11 place-items-center rounded-xl bg-[var(--ky-warning-bg)] text-[var(--ky-warning)]">
            <TriangleAlert className="size-5" aria-hidden />
          </span>
          <p className="mt-4 text-base font-semibold text-[var(--ky-text)]">Couldn't load the activity log</p>
          <p className="mt-1 text-sm text-[var(--ky-text-secondary)]">Check your connection and try again.</p>
          <KyraButton variant="secondary" onClick={() => setFilters((f) => ({ ...f }))} className="mt-5">
            Try again
          </KyraButton>
        </div>
      ) : logs.length === 0 ? (
        <div className={cn(CARD, "mt-5 flex flex-col items-center px-6 py-14 text-center")}>
          <span className="grid size-11 place-items-center rounded-xl bg-[var(--ky-primary-subtle)] text-[var(--ky-primary-text)]">
            <History className="size-5" aria-hidden />
          </span>
          <p className="mt-4 text-base font-semibold text-[var(--ky-text)]">{hasFilters ? "Nothing matches these filters" : "No activity yet"}</p>
          <p className="mt-1 max-w-sm text-sm text-[var(--ky-text-secondary)]">
            {hasFilters ? "Try another record type, action or date." : "Changes to leads, contacts, automations and settings will show up here."}
          </p>
        </div>
      ) : (
        <div className={cn("mt-5 grid gap-4", loading && "opacity-60")} aria-busy={loading || undefined}>
          {days.map(([day, entries]) => (
            <section key={day} aria-labelledby={`day-${day}`} className={cn(CARD, "overflow-hidden")}>
              <h2
                id={`day-${day}`}
                className="border-b border-[var(--ky-border)] bg-[var(--ky-bg-surface-sunken)] px-4 py-2 text-xs font-semibold text-[var(--ky-text-secondary)] sm:px-5"
              >
                {dayLabel(new Date(`${day}T00:00:00`))}
              </h2>
              <ul className="divide-y divide-[var(--ky-border)]">
                {entries.map((log) => (
                  <ActivityRow key={log.id} log={log} />
                ))}
              </ul>
            </section>
          ))}
          <Pagination currentPage={pagination?.page || page} totalPages={pagination?.totalPages || 1} goToPage={setPage} />
        </div>
      )}
    </div>
  );
};

export default ActivityLogsPage;
