import { useEffect, useRef, useState } from "react";
import { ArrowDownUp, CalendarDays, Check, ChevronDown, Columns3, ListFilter, Search, Square, SquareCheck, UserCheck, X } from "lucide-react";

import { DropdownMenu, DropdownMenuContent, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import type { ConfigurationItem } from "@/pages/Settings/configuration/store/configuration.store";

import { LeadAvatar, SOURCE_BRANDS, SourceIcon, type TOwnerOption } from "./lead-cells";
import {
  activeFilterCount,
  COLUMNS,
  DATE_PRESETS,
  formatRange,
  SORTS,
  SOURCES,
  sourceMeta,
  statusLabel,
  STATUSES,
  UNASSIGNED,
  type TColumnId,
  type TLeadListQuery,
  type TSortKey,
} from "./lead-list.model";

export const TOOL_BUTTON =
  "inline-flex h-9 shrink-0 items-center gap-2 rounded-lg border border-gray-200 bg-white px-3 text-sm font-medium text-gray-700 outline-none transition-colors hover:bg-gray-50 focus-visible:ring-2 focus-visible:ring-[var(--ky-brand-400)] disabled:opacity-50";
const TOOL_ACTIVE = "border-[var(--ky-brand-200)] bg-[var(--ky-brand-50)] text-[var(--ky-brand-800)] hover:bg-[var(--ky-brand-50)]";

const toggle = (values: string[], value: string) => (values.includes(value) ? values.filter((item) => item !== value) : [...values, value]);

function Option({ selected, label, count, onClick, dot, icon }: { selected: boolean; label: string; count?: number; onClick: () => void; dot?: string; icon?: React.ReactNode }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={selected}
      onClick={onClick}
      className={cn(
        "flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[var(--ky-brand-400)]",
        selected ? "bg-[var(--ky-brand-50)] text-[var(--ky-brand-800)]" : "text-gray-700 hover:bg-gray-50",
      )}
    >
      {selected ? <Check className="size-4 shrink-0" /> : <Square className="size-4 shrink-0 text-gray-400" />}
      {icon ?? (dot && <span className="size-2 shrink-0 rounded-full" style={{ background: dot }} />)}
      <span className="flex-1 truncate">{label}</span>
      {count != null && <span className={cn("text-xs tabular-nums", selected ? "" : "text-gray-500")}>{count.toLocaleString("en-IN")}</span>}
    </button>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="space-y-1">
      <legend className="mb-1.5 text-sm font-semibold text-gray-900">{title}</legend>
      {children}
    </fieldset>
  );
}

function FiltersPanel({
  query,
  setQuery,
  stages,
  owners,
  statusCounts,
  total,
  onClose,
}: {
  query: TLeadListQuery;
  setQuery: (patch: Partial<TLeadListQuery>) => void;
  stages: ConfigurationItem[];
  owners: TOwnerOption[];
  statusCounts: Record<string, number>;
  total: number;
  onClose: () => void;
}) {
  return (
    <div className="flex max-h-[min(640px,var(--radix-popover-content-available-height,80dvh))] flex-col">
      <div className="flex items-start justify-between gap-3 px-4 pb-3 pt-4">
        <div>
          <p className="text-base font-semibold text-gray-900">Filters</p>
          <p className="text-xs text-gray-500">Refine leads by status, stage, source and owner.</p>
        </div>
        <button type="button" onClick={onClose} aria-label="Close filters" className="grid size-7 place-items-center rounded-md text-gray-500 hover:bg-gray-100">
          <X className="size-4" />
        </button>
      </div>
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 pb-2">
        <Section title="Status">
          {STATUSES.map((status) => (
            <Option
              key={status.value}
              label={status.label}
              count={statusCounts[status.value] ?? 0}
              selected={query.status.includes(status.value)}
              onClick={() => setQuery({ status: toggle(query.status, status.value) })}
            />
          ))}
        </Section>
        {stages.length > 0 && (
          <Section title="Stage">
            {stages.map((stage) => (
              <Option key={stage._id} label={stage.label} dot={stage.color} selected={query.stage.includes(stage.key)} onClick={() => setQuery({ stage: toggle(query.stage, stage.key) })} />
            ))}
          </Section>
        )}
        <Section title="Source">
          {SOURCES.map((source) => (
            <Option key={source.value} label={source.label} dot={source.dot} icon={SOURCE_BRANDS[source.value] ? <SourceIcon value={source.value} /> : undefined} selected={query.source.includes(source.value)} onClick={() => setQuery({ source: toggle(query.source, source.value) })} />
          ))}
        </Section>
        <Section title="Owner">
          <Option label="Unassigned" selected={query.owner.includes(UNASSIGNED)} onClick={() => setQuery({ owner: toggle(query.owner, UNASSIGNED) })} />
          {owners.map((owner) => (
            <Option key={owner.id} label={owner.name} selected={query.owner.includes(owner.id)} onClick={() => setQuery({ owner: toggle(query.owner, owner.id) })} />
          ))}
        </Section>
      </div>
      <div className="flex items-center justify-between gap-3 border-t border-gray-100 px-4 py-3">
        <button
          type="button"
          onClick={() => setQuery({ status: [], stage: [], source: [], owner: [] })}
          className="rounded-lg px-2 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-100"
        >
          Reset
        </button>
        <button type="button" onClick={onClose} className="rounded-lg bg-[var(--ky-brand-600)] px-4 py-2 text-sm font-semibold text-white hover:bg-[var(--ky-brand-700)]">
          Show {total.toLocaleString("en-IN")} result{total === 1 ? "" : "s"}
        </button>
      </div>
    </div>
  );
}

function DatePanel({ query, setQuery, onClose }: { query: TLeadListQuery; setQuery: (patch: Partial<TLeadListQuery>) => void; onClose: () => void }) {
  const [from, setFrom] = useState(query.from);
  const [to, setTo] = useState(query.to);
  const invalid = !!from && !!to && from > to;
  return (
    <div className="space-y-3 p-3">
      <p className="px-1 text-sm font-semibold text-gray-900">Created date</p>
      <div className="grid grid-cols-2 gap-1">
        {DATE_PRESETS.map((preset) => {
          const range = preset.range();
          const active = range.from === query.from && range.to === query.to;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => {
                setQuery(range);
                onClose();
              }}
              className={cn("rounded-lg px-2.5 py-1.5 text-left text-sm", active ? "bg-[var(--ky-brand-50)] font-medium text-[var(--ky-brand-800)]" : "text-gray-700 hover:bg-gray-50")}
            >
              {preset.label}
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => {
            setQuery({ from: "", to: "" });
            onClose();
          }}
          className={cn("rounded-lg px-2.5 py-1.5 text-left text-sm", !query.from && !query.to ? "bg-[var(--ky-brand-50)] font-medium text-[var(--ky-brand-800)]" : "text-gray-700 hover:bg-gray-50")}
        >
          Any date
        </button>
      </div>
      <form
        className="space-y-2 border-t border-gray-100 pt-3"
        onSubmit={(event) => {
          event.preventDefault();
          if (invalid) return;
          setQuery({ from, to });
          onClose();
        }}
      >
        <p className="px-1 text-xs font-medium text-gray-500">Custom range</p>
        <div className="grid grid-cols-2 gap-2">
          <label className="space-y-1 text-xs text-gray-600">
            From
            <input type="date" value={from} max={to || undefined} onChange={(event) => setFrom(event.target.value)} className="h-9 w-full rounded-lg border border-gray-200 bg-white px-2 text-sm text-gray-900" />
          </label>
          <label className="space-y-1 text-xs text-gray-600">
            To
            <input type="date" value={to} min={from || undefined} onChange={(event) => setTo(event.target.value)} className="h-9 w-full rounded-lg border border-gray-200 bg-white px-2 text-sm text-gray-900" />
          </label>
        </div>
        {invalid && <p className="text-xs text-red-600">The start date is after the end date.</p>}
        <button type="submit" disabled={invalid || (!from && !to)} className="w-full rounded-lg bg-[var(--ky-brand-600)] py-2 text-sm font-semibold text-white hover:bg-[var(--ky-brand-700)] disabled:opacity-50">
          Apply range
        </button>
      </form>
    </div>
  );
}

/** Search field: waits for a pause in typing; "/" focuses it. */
function SearchField({ value, onSearch }: { value: string; onSearch: (text: string) => void }) {
  const [text, setText] = useState(value);
  const input = useRef<HTMLInputElement>(null);
  const latest = useRef(value);

  // Back/forward or "Clear all" changed the URL: show it.
  useEffect(() => {
    if (value !== latest.current) {
      latest.current = value;
      setText(value);
    }
  }, [value]);

  useEffect(() => {
    if (text.trim() === latest.current.trim()) return;
    const timer = window.setTimeout(() => {
      latest.current = text.trim();
      onSearch(text.trim());
    }, 350);
    return () => window.clearTimeout(timer);
  }, [text, onSearch]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing = target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable);
      if (event.key === "/" && !typing && !event.metaKey && !event.ctrlKey) {
        event.preventDefault();
        input.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <label className="relative flex h-9 w-full min-w-0 shrink-0 items-center rounded-lg lg:w-auto lg:flex-1 border border-gray-200 bg-white focus-within:border-[var(--ky-brand-300)] focus-within:ring-2 focus-within:ring-[var(--ky-brand-100)]">
      <Search className="pointer-events-none ml-3 size-4 shrink-0 text-gray-400" />
      <input
        ref={input}
        type="search"
        value={text}
        maxLength={100}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Escape" && text) {
            event.preventDefault();
            setText("");
          }
        }}
        placeholder="Search name, email, phone or company"
        aria-label="Search leads"
        className="h-full min-w-0 flex-1 bg-transparent px-2 text-sm text-gray-900 outline-none placeholder:text-gray-400 [&::-webkit-search-cancel-button]:hidden"
      />
      {text ? (
        <button type="button" onClick={() => setText("")} aria-label="Clear search" className="mr-2 grid size-6 place-items-center rounded text-gray-400 hover:bg-gray-100 hover:text-gray-700">
          <X className="size-3.5" />
        </button>
      ) : (
        <kbd className="mr-2 hidden rounded border border-gray-200 px-1.5 font-mono text-[10px] text-gray-400 sm:inline">/</kbd>
      )}
    </label>
  );
}

const ALL_OWNERS = "__all";

/** Quick "Assigned to" filter: one person, Unassigned, or everyone. Several owners can still be picked in Filters. */
function OwnerFilter({ query, setQuery, owners }: { query: TLeadListQuery; setQuery: (patch: Partial<TLeadListQuery>) => void; owners: TOwnerOption[] }) {
  const value = query.owner.length === 1 ? query.owner[0] : query.owner.length ? "" : ALL_OWNERS;
  const ownerName = (id: string) => (id === UNASSIGNED ? "Unassigned" : (owners.find((owner) => owner.id === id)?.name ?? "1 person"));
  const label = query.owner.length === 0 ? "Everyone" : query.owner.length === 1 ? ownerName(query.owner[0]) : `${query.owner.length} people`;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button type="button" className={cn(TOOL_BUTTON, query.owner.length > 0 && TOOL_ACTIVE)} aria-label={`Assigned to: ${label}`}>
          <UserCheck className="size-4" />
          <span className="max-w-[140px] truncate whitespace-nowrap">{query.owner.length ? label : "Assigned to"}</span>
          <ChevronDown className="size-4 text-gray-400" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="max-h-[min(360px,var(--radix-dropdown-menu-content-available-height))] w-60 overflow-y-auto">
        <DropdownMenuLabel className="text-xs text-gray-500">Assigned to</DropdownMenuLabel>
        <DropdownMenuRadioGroup value={value} onValueChange={(next) => setQuery({ owner: next === ALL_OWNERS ? [] : [next] })}>
          <DropdownMenuRadioItem value={ALL_OWNERS}>Everyone</DropdownMenuRadioItem>
          <DropdownMenuRadioItem value={UNASSIGNED} className="gap-2">
            <LeadAvatar className="size-5" />
            Unassigned
          </DropdownMenuRadioItem>
          {owners.length > 0 && <DropdownMenuSeparator />}
          {owners.map((owner) => (
            <DropdownMenuRadioItem key={owner.id} value={owner.id} className="gap-2">
              <LeadAvatar name={owner.name} className="size-5 text-[9px]" />
              <span className="truncate">{owner.name}</span>
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function LeadsToolbar({
  query,
  setQuery,
  stages,
  owners,
  statusCounts,
  total,
  hidden,
  onHiddenChange,
}: {
  query: TLeadListQuery;
  setQuery: (patch: Partial<TLeadListQuery>, options?: { replace?: boolean }) => void;
  stages: ConfigurationItem[];
  owners: TOwnerOption[];
  statusCounts: Record<string, number>;
  total: number;
  hidden: TColumnId[];
  onHiddenChange: (next: TColumnId[]) => void;
}) {
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [dateOpen, setDateOpen] = useState(false);
  // Date and owner have their own buttons, so the Filters badge leaves them out.
  const filterCount = activeFilterCount(query) - (query.from || query.to ? 1 : 0) - (query.owner.length ? 1 : 0);
  const sortLabel = SORTS.find((sort) => sort.key === query.sort)?.label ?? "Newest first";
  const onSearch = (text: string) => setQuery({ search: text }, { replace: true });

  return (
    <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
      <SearchField value={query.search} onSearch={onSearch} />
      <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-0.5 [scrollbar-width:none] lg:mx-0 lg:overflow-visible lg:px-0 lg:pb-0">
        <Popover open={filtersOpen} onOpenChange={setFiltersOpen}>
          <PopoverTrigger asChild>
            <button type="button" className={cn(TOOL_BUTTON, filterCount > 0 && TOOL_ACTIVE)}>
              <ListFilter className="size-4" />
              Filters{filterCount > 0 && ` (${filterCount})`}
            </button>
          </PopoverTrigger>
          <PopoverContent align="end" className="w-[min(360px,calc(100vw-24px))] rounded-xl p-0">
            <FiltersPanel query={query} setQuery={setQuery} stages={stages} owners={owners} statusCounts={statusCounts} total={total} onClose={() => setFiltersOpen(false)} />
          </PopoverContent>
        </Popover>

        <OwnerFilter query={query} setQuery={setQuery} owners={owners} />

        <Popover open={dateOpen} onOpenChange={setDateOpen}>
          <PopoverTrigger asChild>
            <button type="button" className={cn(TOOL_BUTTON, (query.from || query.to) && TOOL_ACTIVE)} aria-label={`Created date: ${formatRange(query.from, query.to)}`}>
              <CalendarDays className="size-4" />
              <span className="whitespace-nowrap">{formatRange(query.from, query.to)}</span>
              <ChevronDown className="size-4 text-gray-400" />
            </button>
          </PopoverTrigger>
          <PopoverContent align="end" className="w-72 rounded-xl p-0">
            {dateOpen && <DatePanel query={query} setQuery={setQuery} onClose={() => setDateOpen(false)} />}
          </PopoverContent>
        </Popover>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button type="button" className={TOOL_BUTTON} aria-label={`Sort: ${sortLabel}`}>
              <ArrowDownUp className="size-4" />
              <span className="whitespace-nowrap">{sortLabel}</span>
              <ChevronDown className="size-4 text-gray-400" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-52">
            <DropdownMenuRadioGroup value={query.sort} onValueChange={(value) => setQuery({ sort: value as TSortKey })}>
              {SORTS.map((sort) => (
                <DropdownMenuRadioItem key={sort.key} value={sort.key}>
                  {sort.label}
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </DropdownMenuContent>
        </DropdownMenu>

        <Popover>
          <PopoverTrigger asChild>
            <button type="button" className={cn(TOOL_BUTTON, "hidden md:inline-flex")}>
              <Columns3 className="size-4" />
              Columns
            </button>
          </PopoverTrigger>
          <PopoverContent align="end" className="w-64 rounded-xl p-2">
            <p className="px-2 pb-1 pt-1 text-sm font-semibold text-gray-900">Columns</p>
            <p className="px-2 pb-2 text-xs text-gray-500">Name is always shown. Saved on this device.</p>
            {COLUMNS.map((column) => {
              const shown = !hidden.includes(column.id);
              return (
                <button
                  key={column.id}
                  type="button"
                  role="checkbox"
                  aria-checked={shown}
                  onClick={() => onHiddenChange(shown ? [...hidden, column.id] : hidden.filter((id) => id !== column.id))}
                  className="flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left text-sm text-gray-700 hover:bg-gray-50"
                >
                  {shown ? <SquareCheck className="size-4 text-[var(--ky-brand-600)]" /> : <Square className="size-4 text-gray-400" />}
                  {column.label}
                </button>
              );
            })}
          </PopoverContent>
        </Popover>
      </div>
    </div>
  );
}

type TChip = { key: string; label: string; patch: Partial<TLeadListQuery> };

/** The active filters in words, e.g. "Status: Open + Pending" (chips and the PDF report). */
export const describeFilters = (query: TLeadListQuery, stageLabel: (key: string) => string, ownerLabel: (id: string) => string): TChip[] => {
  const chips: TChip[] = [];
  if (query.status.length) chips.push({ key: "status", label: `Status: ${query.status.map(statusLabel).join(" + ")}`, patch: { status: [] } });
  if (query.stage.length) chips.push({ key: "stage", label: `Stage: ${query.stage.map(stageLabel).join(" + ")}`, patch: { stage: [] } });
  if (query.source.length) chips.push({ key: "source", label: `Source: ${query.source.map((value) => sourceMeta(value).label).join(" + ")}`, patch: { source: [] } });
  if (query.owner.length) chips.push({ key: "owner", label: `Owner: ${query.owner.map(ownerLabel).join(" + ")}`, patch: { owner: [] } });
  if (query.from || query.to) chips.push({ key: "date", label: `Created: ${formatRange(query.from, query.to)}`, patch: { from: "", to: "" } });
  if (query.search) chips.push({ key: "search", label: `Search: “${query.search}”`, patch: { search: "" } });
  return chips;
};

/** One removable chip per active filter, plus Clear all. */
export function FilterChips({
  query,
  setQuery,
  stageLabel,
  ownerLabel,
}: {
  query: TLeadListQuery;
  setQuery: (patch: Partial<TLeadListQuery>) => void;
  stageLabel: (key: string) => string;
  ownerLabel: (id: string) => string;
}) {
  const chips = describeFilters(query, stageLabel, ownerLabel).map((chip) => ({ ...chip, clear: () => setQuery(chip.patch) }));
  if (!chips.length) return null;

  return (
    <div className="flex flex-wrap items-center gap-2">
      {chips.map((chip) => (
        <span key={chip.key} className="inline-flex max-w-full items-center gap-1 rounded-lg bg-[var(--ky-brand-50)] py-1 pl-2.5 pr-1 text-xs font-medium text-[var(--ky-brand-800)]">
          <span className="truncate">{chip.label}</span>
          <button type="button" onClick={chip.clear} aria-label={`Remove ${chip.label}`} className="grid size-5 place-items-center rounded hover:bg-[var(--ky-brand-100)]">
            <X className="size-3" />
          </button>
        </span>
      ))}
      <button
        type="button"
        onClick={() => setQuery({ status: [], stage: [], source: [], owner: [], from: "", to: "", search: "" })}
        className="rounded px-1 text-xs font-semibold text-[var(--ky-brand-700)] hover:underline"
      >
        Clear all
      </button>
    </div>
  );
}
