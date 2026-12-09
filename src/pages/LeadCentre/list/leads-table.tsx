import { Link } from "react-router-dom";
import { ArrowDown, ArrowUp, ArrowUpDown, Check, ChevronDown, ChevronLeft, ChevronRight, Copy, Download, ExternalLink, Minus, MoreHorizontal, UserRound, X, Activity, AlarmClock, CalendarPlus, MessageCircle, CircleDot, Gauge, Layers, Phone, Radio, UserCheck, type LucideIcon } from "lucide-react";

import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import type { ConfigurationItem } from "@/pages/Settings/configuration/store/configuration.store";

import { dueLabel } from "@/components/follow-ups/follow-up.api";

import { LeadAvatar, OwnerCell, ScoreCell, SourcePill, StageCell, StatusPill, type TOwnerOption } from "./lead-cells";
import { formatDay, formatPhone, formatShortDay, PAGE_SIZES, timeAgo, type TColumnId, type TLeadListQuery, type TLeadRow, type TSortKey } from "./lead-list.model";

// ---------- selection checkbox (Figma: unchecked / checked / indeterminate) ----------

export function SelectBox({ state, onChange, label }: { state: boolean | "mixed"; onChange: () => void; label: string }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={state}
      aria-label={label}
      onClick={(event) => {
        event.stopPropagation();
        onChange();
      }}
      className={cn(
        "grid size-[18px] shrink-0 place-items-center rounded-[5px] border outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[var(--ky-brand-400)]",
        state ? "border-[var(--ky-brand-600)] bg-[var(--ky-brand-600)] text-white" : "border-gray-300 bg-white hover:border-gray-400",
      )}
    >
      {state === "mixed" ? <Minus className="size-3" strokeWidth={3} /> : state ? <Check className="size-3" strokeWidth={3} /> : null}
    </button>
  );
}

// ---------- row actions ----------

function RowMenu({ lead, href }: { lead: TLeadRow; href: string }) {
  const copy = (text?: string) => text && void navigator.clipboard?.writeText(text).catch(() => undefined);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          onClick={(event) => event.stopPropagation()}
          aria-label={`Actions for ${lead.name}`}
          className="grid size-8 place-items-center rounded-lg text-gray-500 outline-none hover:bg-gray-100 hover:text-gray-900 focus-visible:ring-2 focus-visible:ring-[var(--ky-brand-400)]"
        >
          <MoreHorizontal className="size-4" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48" onClick={(event) => event.stopPropagation()}>
        <DropdownMenuItem asChild>
          <Link to={href} className="gap-2">
            <ExternalLink className="size-4" /> Open lead
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem disabled={!lead.phone} onSelect={() => copy(lead.phone)} className="gap-2">
          <Copy className="size-4" /> Copy phone
        </DropdownMenuItem>
        <DropdownMenuItem disabled={!lead.email} onSelect={() => copy(lead.email)} className="gap-2">
          <Copy className="size-4" /> Copy email
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

// ---------- table ----------

type TTableProps = {
  rows: TLeadRow[];
  loading: boolean;
  initial: boolean;
  size: number;
  hidden: TColumnId[];
  sort: TSortKey;
  onSort: (sort: TSortKey) => void;
  selected: Set<string>;
  onToggle: (id: string) => void;
  onTogglePage: () => void;
  hrefFor: (lead: TLeadRow) => string;
  onOpen: (lead: TLeadRow) => void;
  stages: ConfigurationItem[];
  stageByKey: Map<string, ConfigurationItem>;
  canEdit: boolean;
  onStageChange: (lead: TLeadRow, stage: string) => void;
};

const TH = "h-10 whitespace-nowrap px-2 text-left text-xs font-medium text-gray-500";
const TD = "px-2 py-2.5 align-middle";

const HEAD_ICON = "size-3.5 shrink-0 text-gray-400";

function Head({ icon: Icon, label }: { icon: LucideIcon; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <Icon aria-hidden className={HEAD_ICON} />
      {label}
    </span>
  );
}

function SortHeader({ icon: HeadIcon, label, asc, desc, sort, onSort }: { icon: LucideIcon; label: string; asc?: TSortKey; desc?: TSortKey; sort: TSortKey; onSort: (sort: TSortKey) => void }) {
  const active = sort === asc || sort === desc;
  const Icon = !active ? ArrowUpDown : sort === asc ? ArrowUp : ArrowDown;
  const next = sort === desc && asc ? asc : (desc ?? asc)!;
  return (
    <button type="button" onClick={() => onSort(next)} className={cn("inline-flex items-center gap-1 rounded outline-none hover:text-gray-900 focus-visible:ring-2 focus-visible:ring-[var(--ky-brand-400)]", active && "text-gray-900")}>
      <HeadIcon aria-hidden className={HEAD_ICON} />
      {label}
      <Icon className={cn("size-3.5", !active && "text-gray-400")} />
    </button>
  );
}

export function LeadsTable(props: TTableProps) {
  const { rows, hidden, selected, sort, onSort } = props;
  const show = (id: TColumnId) => !hidden.includes(id);
  const pageState: boolean | "mixed" = rows.length > 0 && rows.every((row) => selected.has(row.id)) ? true : rows.some((row) => selected.has(row.id)) ? "mixed" : false;

  return (
    <div className="relative overflow-x-auto">
      <table className={cn("w-full min-w-[960px] border-collapse text-[13px] transition-opacity", props.loading && !props.initial && "opacity-60")}>
        <thead className="border-y border-gray-200 bg-gray-50">
          <tr>
            <th className={cn(TH, "w-11 pl-4")}>
              <SelectBox state={pageState} onChange={props.onTogglePage} label={pageState === true ? "Unselect all on this page" : "Select all on this page"} />
            </th>
            <th className={TH} aria-sort={sort === "name" ? "ascending" : undefined}>
              <SortHeader icon={UserRound} label="Name" asc="name" sort={sort} onSort={onSort} />
            </th>
            {show("phone") && <th className={TH}><Head icon={Phone} label="Phone" /></th>}
            {show("source") && <th className={TH}><Head icon={Radio} label="Source" /></th>}
            {show("stage") && <th className={TH}><Head icon={Layers} label="Stage" /></th>}
            {show("status") && <th className={TH}><Head icon={CircleDot} label="Status" /></th>}
            {show("owner") && <th className={TH}><Head icon={UserCheck} label="Owner" /></th>}
            {show("followUp") && <th className={TH}><Head icon={AlarmClock} label="Next follow-up" /></th>}
            {show("score") && (
              <th className={TH}>
                <SortHeader icon={Gauge} label="Score" desc="score" sort={sort} onSort={onSort} />
              </th>
            )}
            {show("activity") && (
              <th className={TH}>
                <SortHeader icon={Activity} label="Last activity" desc="activity" sort={sort} onSort={onSort} />
              </th>
            )}
            {show("created") && (
              <th className={TH}>
                <SortHeader icon={CalendarPlus} label="Created" asc="oldest" desc="newest" sort={sort} onSort={onSort} />
              </th>
            )}
            <th className={cn(TH, "w-10")}>
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {props.initial
            ? Array.from({ length: Math.min(props.size, 8) }, (_, index) => (
                <tr key={index} className="border-b border-gray-100">
                  <td className={cn(TD, "pl-4")}>
                    <Skeleton className="size-[18px] rounded" />
                  </td>
                  <td className={TD}>
                    <div className="flex items-center gap-3">
                      <Skeleton className="size-8 rounded-full" />
                      <div className="space-y-1.5">
                        <Skeleton className="h-3.5 w-32" />
                        <Skeleton className="h-3 w-40" />
                      </div>
                    </div>
                  </td>
                  {Array.from({ length: 9 - hidden.length }, (_, cell) => (
                    <td key={cell} className={TD}>
                      <Skeleton className="h-4 w-20" />
                    </td>
                  ))}
                  <td className={TD} />
                </tr>
              ))
            : rows.map((lead) => {
                const isSelected = selected.has(lead.id);
                return (
                  <tr
                    key={lead.id}
                    onClick={() => props.onOpen(lead)}
                    className={cn("group cursor-pointer border-b border-gray-100 transition-colors hover:bg-gray-50", isSelected && "bg-[var(--ky-brand-50)] hover:bg-[var(--ky-brand-50)]")}
                  >
                    <td className={cn(TD, "pl-4")}>
                      <SelectBox state={isSelected} onChange={() => props.onToggle(lead.id)} label={`Select ${lead.name}`} />
                    </td>
                    <td className={cn(TD, "max-w-[190px]")}>
                      <div className="flex min-w-0 items-center gap-3">
                        <LeadAvatar name={lead.name} />
                        <div className="min-w-0">
                          <Link to={props.hrefFor(lead)} onClick={(event) => event.stopPropagation()} className="block truncate font-semibold text-gray-900 outline-none hover:underline focus-visible:underline">
                            {lead.name || "Unnamed lead"}
                          </Link>
                          <p className="truncate text-xs text-gray-500">{lead.email || lead.company || "No email"}</p>
                        </div>
                      </div>
                    </td>
                    {show("phone") && <td className={cn(TD, "whitespace-nowrap tabular-nums text-gray-700")}>{formatPhone(lead.phone)}</td>}
                    {show("source") && (
                      <td className={TD}>
                        <SourcePill value={lead.source?.name} />
                      </td>
                    )}
                    {show("stage") && (
                      <td className={TD} onClick={(event) => event.stopPropagation()}>
                        <StageCell lead={lead} stages={props.stages} stageByKey={props.stageByKey} canEdit={props.canEdit} onChange={props.onStageChange} />
                      </td>
                    )}
                    {show("status") && (
                      <td className={TD}>
                        <StatusPill value={lead.status} />
                      </td>
                    )}
                    {show("owner") && (
                      <td className={cn(TD, "max-w-[140px]")}>
                        <OwnerCell owner={lead.owner} />
                      </td>
                    )}
                    {show("followUp") && (
                      <td className={TD}>
                        <FollowUpCell followUp={lead.nextFollowUp} />
                      </td>
                    )}
                    {show("score") && (
                      <td className={TD}>
                        <ScoreCell score={lead.score} />
                      </td>
                    )}
                    {show("activity") && <td className={cn(TD, "whitespace-nowrap text-gray-600")}>{timeAgo(lead.updatedAt)}</td>}
                    {show("created") && (
                      <td className={cn(TD, "whitespace-nowrap text-gray-600")} title={formatDay(lead.createdAt)}>
                        {formatShortDay(lead.createdAt)}
                      </td>
                    )}
                    <td className={cn(TD, "pr-2 text-right")} onClick={(event) => event.stopPropagation()}>
                      <RowMenu lead={lead} href={props.hrefFor(lead)} />
                    </td>
                  </tr>
                );
              })}
        </tbody>
      </table>
    </div>
  );
}

// ---------- phone cards (Figma: cards replace the table below 768px) ----------

export function LeadCards(props: TTableProps) {
  if (props.initial) {
    return (
      <ul className="space-y-2 p-3">
        {Array.from({ length: 5 }, (_, index) => (
          <li key={index} className="rounded-xl border border-gray-200 p-3">
            <div className="flex items-center gap-3">
              <Skeleton className="size-9 rounded-full" />
              <div className="flex-1 space-y-1.5">
                <Skeleton className="h-3.5 w-36" />
                <Skeleton className="h-3 w-44" />
              </div>
            </div>
          </li>
        ))}
      </ul>
    );
  }
  return (
    <ul className={cn("space-y-2 p-3 transition-opacity", props.loading && "opacity-60")}>
      {props.rows.map((lead) => {
        const isSelected = props.selected.has(lead.id);
        return (
          <li
            key={lead.id}
            onClick={() => props.onOpen(lead)}
            className={cn("cursor-pointer rounded-xl border border-gray-200 bg-white p-3 transition-colors active:bg-gray-50", isSelected && "border-[var(--ky-brand-300)] bg-[var(--ky-brand-50)]")}
          >
            <div className="flex items-start gap-3">
              <LeadAvatar name={lead.name} className="size-9" />
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <Link to={props.hrefFor(lead)} onClick={(event) => event.stopPropagation()} className="truncate font-semibold text-gray-900">
                    {lead.name || "Unnamed lead"}
                  </Link>
                  <SelectBox state={isSelected} onChange={() => props.onToggle(lead.id)} label={`Select ${lead.name}`} />
                </div>
                <p className="truncate text-xs text-gray-500">{lead.email || formatPhone(lead.phone)}</p>
                <div className="mt-2 flex flex-wrap items-center gap-1.5" onClick={(event) => event.stopPropagation()}>
                  <StageCell lead={lead} stages={props.stages} stageByKey={props.stageByKey} canEdit={props.canEdit} onChange={props.onStageChange} />
                  <StatusPill value={lead.status} />
                  <SourcePill value={lead.source?.name} />
                </div>
                <div className="mt-2 flex items-center justify-between gap-2 text-xs text-gray-500">
                  <span className="flex min-w-0 items-center gap-1">
                    <UserRound className="size-3.5 shrink-0" />
                    <span className="truncate">{lead.owner?.name || "Unassigned"}</span>
                  </span>
                  <span className="shrink-0">
                    Score <b className="font-semibold text-gray-800">{Math.round(lead.score ?? 0)}</b> · {timeAgo(lead.updatedAt)}
                  </span>
                </div>
                {lead.nextFollowUp && (
                  <div className="mt-2">
                    <FollowUpCell followUp={lead.nextFollowUp} />
                  </div>
                )}
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

// ---------- pager ----------

const pageWindow = (page: number, last: number): (number | "…")[] => {
  if (last <= 7) return Array.from({ length: last }, (_, index) => index + 1);
  const pages = new Set([1, last, page - 1, page, page + 1]);
  const sorted = [...pages].filter((value) => value >= 1 && value <= last).sort((a, b) => a - b);
  const out: (number | "…")[] = [];
  sorted.forEach((value, index) => {
    if (index && value - sorted[index - 1] > 1) out.push("…");
    out.push(value);
  });
  return out;
};

export function Pager({ query, total, totalPages, setQuery }: { query: TLeadListQuery; total: number; totalPages: number; setQuery: (patch: Partial<TLeadListQuery>) => void }) {
  const first = total === 0 ? 0 : (query.page - 1) * query.size + 1;
  const last = Math.min(total, query.page * query.size);
  const go = (page: number) => {
    setQuery({ page });
    document.querySelector("[data-leads-top]")?.scrollIntoView({ block: "start", behavior: "smooth" });
  };
  const arrow = "grid size-8 place-items-center rounded-lg text-gray-600 outline-none hover:bg-gray-100 focus-visible:ring-2 focus-visible:ring-[var(--ky-brand-400)] disabled:pointer-events-none disabled:opacity-40";
  return (
    <nav aria-label="Pages" className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 px-4 py-3">
      <div className="flex items-center gap-2 text-sm text-gray-600">
        <span className="hidden sm:inline">Rows per page</span>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button type="button" aria-label={`Rows per page: ${query.size}`} className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-2.5 text-sm text-gray-900 hover:bg-gray-50">
              {query.size} <ChevronDown className="size-3.5 text-gray-400" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-36">
            <DropdownMenuLabel className="text-xs text-gray-500">Rows per page</DropdownMenuLabel>
            {PAGE_SIZES.map((size) => (
              <DropdownMenuItem key={size} onSelect={() => setQuery({ size })} className="justify-between">
                {size} {size === query.size && <Check className="size-4 text-[var(--ky-brand-600)]" />}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <div className="flex items-center gap-1">
        <span className="mr-2 text-sm tabular-nums text-gray-600">
          {first.toLocaleString("en-IN")}–{last.toLocaleString("en-IN")} of {total.toLocaleString("en-IN")}
        </span>
        <button type="button" className={arrow} onClick={() => go(query.page - 1)} disabled={query.page <= 1} aria-label="Previous page">
          <ChevronLeft className="size-4" />
        </button>
        <span className="hidden items-center gap-1 sm:flex">
          {pageWindow(query.page, totalPages).map((value, index) =>
            value === "…" ? (
              <span key={`gap-${index}`} className="px-1 text-gray-400">
                …
              </span>
            ) : (
              <button
                key={value}
                type="button"
                onClick={() => go(value)}
                aria-current={value === query.page ? "page" : undefined}
                className={cn(
                  "grid h-8 min-w-8 place-items-center rounded-lg px-2 text-sm tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-[var(--ky-brand-400)]",
                  value === query.page ? "border border-[var(--ky-brand-200)] bg-[var(--ky-brand-50)] font-semibold text-[var(--ky-brand-700)]" : "text-gray-700 hover:bg-gray-100",
                )}
              >
                {value}
              </button>
            ),
          )}
        </span>
        <button type="button" className={arrow} onClick={() => go(query.page + 1)} disabled={query.page >= totalPages} aria-label="Next page">
          <ChevronRight className="size-4" />
        </button>
      </div>
    </nav>
  );
}

// ---------- bulk bar (Figma "Selection & pagination") ----------

export function BulkBar({
  count,
  total,
  allMatching,
  pageCount,
  onSelectAllMatching,
  onClear,
  owners,
  stages,
  canEdit,
  canExport,
  busy,
  onAssign,
  onStage,
  onExport,
}: {
  count: number;
  total: number;
  allMatching: boolean;
  pageCount: number;
  onSelectAllMatching: () => void;
  onClear: () => void;
  owners: TOwnerOption[];
  stages: ConfigurationItem[];
  canEdit: boolean;
  canExport: boolean;
  busy: boolean;
  onAssign: (owner: string | null) => void;
  onStage: (stage: string) => void;
  onExport: () => void;
}) {
  const action = "inline-flex h-8 shrink-0 items-center gap-1 rounded-lg px-2.5 text-sm font-medium text-gray-800 outline-none hover:bg-gray-100 focus-visible:ring-2 focus-visible:ring-[var(--ky-brand-400)] disabled:pointer-events-none disabled:opacity-40";
  const editDisabled = busy || allMatching || !canEdit;
  return (
    <div role="region" aria-label="Bulk actions" className="sticky bottom-3 z-20 mx-3 mb-3 flex flex-wrap items-center gap-1 rounded-xl border border-gray-200 bg-white px-3 py-2 shadow-lg sm:flex-nowrap">
      <p className="mr-auto flex min-w-0 items-center gap-2 text-sm">
        <span className="font-semibold tabular-nums text-gray-900">{(allMatching ? total : count).toLocaleString("en-IN")} selected</span>
        {!allMatching && count === pageCount && total > count && (
          <button type="button" onClick={onSelectAllMatching} className="truncate font-medium text-[var(--ky-brand-700)] hover:underline">
            Select all {total.toLocaleString("en-IN")}
          </button>
        )}
        {allMatching && <span className="hidden truncate text-xs text-gray-500 md:inline">All matching leads · export only</span>}
      </p>
      {canEdit && (
        <>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button type="button" className={action} disabled={editDisabled}>
                Assign <ChevronDown className="size-3.5 text-gray-400" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="max-h-72 w-56 overflow-y-auto">
              <DropdownMenuLabel className="text-xs text-gray-500">Assign to</DropdownMenuLabel>
              {owners.map((owner) => (
                <DropdownMenuItem key={owner.id} onSelect={() => onAssign(owner.id)}>
                  {owner.name}
                </DropdownMenuItem>
              ))}
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={() => onAssign(null)} className="text-gray-600">
                Unassign
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button type="button" className={action} disabled={editDisabled || stages.length === 0}>
                Change stage <ChevronDown className="size-3.5 text-gray-400" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="max-h-72 w-52 overflow-y-auto">
              <DropdownMenuLabel className="text-xs text-gray-500">Move to stage</DropdownMenuLabel>
              {stages.map((stage) => (
                <DropdownMenuItem key={stage._id} onSelect={() => onStage(stage.key)} className="gap-2">
                  <span className="size-2 rounded-full" style={{ background: stage.color || "#64748b" }} />
                  {stage.label}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </>
      )}
      {canExport && (
        <button type="button" className={action} onClick={onExport} disabled={busy}>
          <Download className="size-4" /> Export
        </button>
      )}
      <button type="button" onClick={onClear} aria-label="Clear selection" className="grid size-8 place-items-center rounded-lg text-gray-500 hover:bg-gray-100 hover:text-gray-900">
        <X className="size-4" />
      </button>
    </div>
  );
}

const DUE_TONE = {
  danger: "bg-red-50 text-red-700",
  warning: "bg-amber-50 text-amber-800",
  normal: "bg-gray-100 text-gray-700",
  muted: "bg-gray-100 text-gray-500",
} as const;

/** Next open follow-up: when (red overdue, amber today), what, and whether it was set on a chat. */
function FollowUpCell({ followUp }: { followUp?: TLeadRow["nextFollowUp"] }) {
  if (!followUp) return <span className="text-gray-400">—</span>;
  const due = dueLabel(followUp.dueAt);
  const more = followUp.open > 1 ? ` (+${followUp.open - 1} more)` : "";
  return (
    <span className="flex min-w-0 max-w-[200px] flex-col gap-0.5" title={`${followUp.title}${more}`}>
      <span className={cn("inline-flex w-fit items-center gap-1 whitespace-nowrap rounded-md px-1.5 py-0.5 text-xs font-medium", DUE_TONE[due.tone])}>
        <AlarmClock aria-hidden className="size-3 shrink-0" />
        {due.text}
      </span>
      <span className="flex min-w-0 items-center gap-1 text-xs text-gray-500">
        {followUp.fromChat && <MessageCircle aria-label="Set on a chat" className="size-3 shrink-0" />}
        <span className="truncate">{followUp.title}</span>
        {followUp.open > 1 && <span className="shrink-0 tabular-nums">+{followUp.open - 1}</span>}
      </span>
    </span>
  );
}
