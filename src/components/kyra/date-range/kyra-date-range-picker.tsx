import { CalendarDays, Check, ChevronDown, ChevronLeft, ChevronRight, X } from "lucide-react";
import { format, startOfMonth, subMonths } from "date-fns";
import { memo, useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";

import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

import {
  DATE_PRESETS,
  daysInRange,
  formatDay,
  fromYmd,
  leadingBlanks,
  matchPreset,
  monthsBetween,
  parseTypedDate,
  presetRange,
  rangeLabel,
  toYmd,
  type DatePresetId,
  type DateRangeValue,
} from "./date-range.utils";

/**
 * Date range picker (Google Ads style): presets on the left, start / end fields, and a
 * month list that scrolls. Changes apply on "Apply". Opens below the button, flips
 * above when there's no room, and never grows past the screen (its panes scroll).
 */

export type KyraDateRangePickerProps = {
  value: DateRangeValue;
  onChange: (value: DateRangeValue, preset: DatePresetId | null) => void;
  /** Trigger text when nothing is picked. */
  emptyLabel?: string;
  /** Offer "Any date" to clear the filter. */
  allowClear?: boolean;
  presets?: DatePresetId[];
  /** Earliest / latest selectable day. Default: 5 years back … today. */
  minDate?: Date;
  maxDate?: Date;
  /** Longest range allowed, in days (the API's limit). */
  maxDays?: number;
  align?: "start" | "center" | "end";
  /** Accessible name, e.g. "Created date". */
  label?: string;
  className?: string;
  triggerClassName?: string;
  /** Extra classes for the trigger when a range is set (e.g. the toolbar's "active" look). */
  activeClassName?: string;
};

type Field = "from" | "to";

const DOW = ["M", "T", "W", "T", "F", "S", "S"];
const DOW_FULL = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

// Month geometry, in px, so the list can be virtual: only months near the view are rendered.
const LABEL_H = 36; // "DEC 2026"
const ROW_H = 36; // one week
const GAP_H = 8; // space under a month
const OVERSCAN = 400;
const monthHeight = (m: Date) => {
  const days = new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate();
  return LABEL_H + Math.ceil((leadingBlanks(m) + days) / 7) * ROW_H + GAP_H;
};

const dayKey = (d: Date) => d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
const keyToDate = (key: number) => new Date(Math.floor(key / 10000), (Math.floor(key / 100) % 100) - 1, key % 100);

/* ------------------------------------------------------------------ one month */

type MonthProps = {
  monthTime: number;
  offset: number;
  /** Selection clipped to this month (0 = none), so a month only re-renders when its own days change. */
  from: number;
  to: number;
  min: number;
  max: number;
  today: number;
  focus: number;
  onPick: (key: number) => void;
  onHover: (key: number) => void;
};

const Month = memo(function Month({ monthTime, offset, from, to, min, max, today, focus, onPick, onHover }: MonthProps) {
  const start = new Date(monthTime);
  const count = new Date(start.getFullYear(), start.getMonth() + 1, 0).getDate();
  const blanks = leadingBlanks(start);
  const base = start.getFullYear() * 10000 + (start.getMonth() + 1) * 100;
  const low = from && to ? Math.min(from, to) : from;
  const high = from && to ? Math.max(from, to) : from;

  return (
    <div data-month={monthTime} className="px-3" style={{ position: "absolute", top: offset, left: 0, right: 0 }}>
      <p className="flex h-9 items-end px-1 pb-1.5 text-xs font-semibold uppercase tracking-wide text-[var(--ky-text-secondary)]">{format(start, "MMM yyyy")}</p>
      <div role="grid" aria-label={format(start, "MMMM yyyy")} className="grid grid-cols-7">
        {Array.from({ length: blanks }, (_, i) => (
          <span key={`b${i}`} aria-hidden />
        ))}
        {Array.from({ length: count }, (_, i) => {
          const key = base + i + 1;
          const disabled = key < min || key > max;
          const inRange = !!low && key >= low && key <= high;
          const isEdge = key === low || key === high;
          const single = low === high;
          const col = (blanks + i) % 7;
          return (
            <div
              key={key}
              role="gridcell"
              aria-selected={inRange || undefined}
              className={cn(
                "flex h-9 items-center justify-center",
                inRange && !single && "bg-[var(--ky-primary-subtle)]",
                inRange && !single && key === low && "rounded-l-full",
                inRange && !single && key === high && "rounded-r-full",
                inRange && !single && col === 0 && "rounded-l-full",
                inRange && !single && col === 6 && "rounded-r-full",
              )}
            >
              <button
                type="button"
                data-day={key}
                tabIndex={key === focus ? 0 : -1}
                disabled={disabled}
                onClick={() => onPick(key)}
                onMouseEnter={() => onHover(key)}
                aria-label={`${format(keyToDate(key), "EEEE d MMMM yyyy")}${key === today ? ", today" : ""}`}
                aria-current={key === today ? "date" : undefined}
                className={cn(
                  "grid size-9 place-items-center rounded-full text-sm tabular-nums outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]",
                  disabled
                    ? "cursor-not-allowed text-[var(--ky-text-disabled)]"
                    : isEdge
                      ? "bg-[var(--ky-brand-solid)] font-semibold text-[var(--ky-brand-on-solid)]"
                      : inRange
                        ? "text-[var(--ky-primary-text)] hover:bg-[var(--ky-primary-subtle-hover)]"
                        : "text-[var(--ky-text)] hover:bg-[var(--ky-bg-surface-sunken)]",
                  key === today && !isEdge && "font-semibold text-[var(--ky-primary-text)] ring-1 ring-inset ring-[var(--ky-primary-subtle-border)]",
                )}
              >
                {i + 1}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
});

/* ------------------------------------------------------------------ the panel */

function DateField({ id, label, value, active, onFocus, onCommit }: { id: string; label: string; value: Date | null; active: boolean; onFocus: () => void; onCommit: (date: Date | null, raw: string) => void }) {
  const [text, setText] = useState(formatDay(value));
  const [invalid, setInvalid] = useState(false);
  useEffect(() => {
    setText(formatDay(value));
    setInvalid(false);
  }, [value]);
  const commit = () => {
    if (text.trim() === formatDay(value)) return;
    const parsed = parseTypedDate(text);
    setInvalid(!!text.trim() && !parsed);
    onCommit(parsed, text);
  };
  return (
    <label
      htmlFor={id}
      className={cn(
        "flex min-w-0 flex-1 flex-col rounded-lg border bg-[var(--ky-bg-surface)] px-3 py-1.5 transition-colors",
        invalid ? "border-[var(--ky-danger)]" : active ? "border-[var(--ky-brand-solid)] ring-1 ring-[var(--ky-brand-solid)]" : "border-[var(--ky-border)]",
      )}
    >
      <span className="text-[11px] font-medium text-[var(--ky-text-secondary)]">{label}</span>
      <input
        id={id}
        value={text}
        placeholder="—"
        autoComplete="off"
        aria-invalid={invalid || undefined}
        onFocus={onFocus}
        onChange={(e) => setText(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            commit();
          }
        }}
        className="min-w-0 bg-transparent text-sm text-[var(--ky-text)] outline-none placeholder:text-[var(--ky-text-secondary)]"
      />
    </label>
  );
}

function Panel({
  value,
  presets,
  allowClear,
  minDate,
  maxDate,
  maxDays,
  onApply,
  onCancel,
}: {
  value: DateRangeValue;
  presets: DatePresetId[];
  allowClear: boolean;
  minDate: Date;
  maxDate: Date;
  maxDays?: number;
  onApply: (value: DateRangeValue, preset: DatePresetId | null) => void;
  onCancel: () => void;
}) {
  const uid = useId();
  const [from, setFrom] = useState<Date | null>(() => fromYmd(value.from));
  const [to, setTo] = useState<Date | null>(() => fromYmd(value.to));
  const [preset, setPreset] = useState<DatePresetId | "custom" | "any">(() =>
    matchPreset(value, presets) ?? (value.from || value.to ? "custom" : allowClear ? "any" : "custom"),
  );
  const [field, setField] = useState<Field>(value.from && !value.to ? "to" : "from");
  const [hover, setHover] = useState(0);
  const [visibleMonth, setVisibleMonth] = useState(() => startOfMonth(fromYmd(value.from) ?? maxDate).getTime());

  const scroller = useRef<HTMLDivElement>(null);
  const months = useMemo(() => monthsBetween(minDate, maxDate), [minDate, maxDate]);
  const min = dayKey(minDate);
  const max = dayKey(maxDate);
  const today = dayKey(new Date());
  const [focus, setFocus] = useState(() => (from ? dayKey(from) : Math.min(today, max)));

  // Where each month sits in the scroll list.
  const layout = useMemo(() => {
    let top = 0;
    const offsets = months.map((m) => {
      const at = top;
      top += monthHeight(m);
      return at;
    });
    return { offsets, total: top, index: new Map(months.map((m, i) => [m.getTime(), i])) };
  }, [months]);
  const [view, setView] = useState({ top: 0, height: 360 });

  const scrollToMonth = useCallback(
    (time: number, smooth = false) => {
      const box = scroller.current;
      const i = layout.index.get(time);
      if (!box || i == null) return;
      const top = layout.offsets[i];
      if (smooth && typeof box.scrollTo === "function") box.scrollTo({ top, behavior: "smooth" });
      else box.scrollTop = top;
      setView({ top, height: box.clientHeight || 360 });
    },
    [layout],
  );

  // Open on the selected month (or the latest one).
  useLayoutEffect(() => {
    scrollToMonth(startOfMonth(from ?? maxDate).getTime());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Read the scroll position once per frame: which months to render, and the header month.
  const frame = useRef(0);
  const onScroll = () => {
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      const box = scroller.current;
      if (!box) return;
      setView({ top: box.scrollTop, height: box.clientHeight || 360 });
      const probe = box.scrollTop + 24;
      let i = 0;
      while (i + 1 < layout.offsets.length && layout.offsets[i + 1] <= probe) i += 1;
      if (months[i]) setVisibleMonth(months[i].getTime());
    });
  };
  useEffect(() => () => cancelAnimationFrame(frame.current), []);
  const first = Math.max(0, layout.offsets.findIndex((top, i) => top + monthHeight(months[i]) >= view.top - OVERSCAN));
  let last = first;
  while (last + 1 < months.length && layout.offsets[last + 1] <= view.top + view.height + OVERSCAN) last += 1;

  const pick = useCallback(
    (key: number) => {
      const date = keyToDate(key);
      setPreset("custom");
      setFocus(key);
      if (field === "from" || !from || (from && to)) {
        setFrom(date);
        setTo(null);
        setField("to");
        return;
      }
      if (key < dayKey(from)) {
        setTo(from);
        setFrom(date);
      } else setTo(date);
      setField("from");
      setHover(0);
    },
    [field, from, to],
  );
  // Stable handlers so the memoised months don't re-render on every state change.
  const pickRef = useRef(pick);
  pickRef.current = pick;
  const onPick = useCallback((key: number) => pickRef.current(key), []);
  const choosingEnd = !!from && !to;
  const choosingRef = useRef(choosingEnd);
  choosingRef.current = choosingEnd;
  const onHover = useCallback((key: number) => {
    if (choosingRef.current) setHover(key);
  }, []);

  const choosePreset = (id: DatePresetId) => {
    const range = presetRange(id);
    setPreset(id);
    setFrom(fromYmd(range.from));
    setTo(fromYmd(range.to));
    setField("from");
    const start = fromYmd(range.from)!;
    setFocus(dayKey(start));
    scrollToMonth(startOfMonth(start).getTime(), true);
  };

  const commitField = (which: Field) => (date: Date | null, raw: string) => {
    setPreset("custom");
    if (!date) {
      if (!raw.trim()) (which === "from" ? setFrom : setTo)(null);
      return;
    }
    const key = Math.min(Math.max(dayKey(date), min), max);
    const clamped = keyToDate(key);
    if (which === "from") {
      setFrom(clamped);
      if (to && key > dayKey(to)) setTo(null);
      setField("to");
    } else {
      if (from && key < dayKey(from)) {
        setTo(from);
        setFrom(clamped);
      } else setTo(clamped);
    }
    setFocus(key);
    scrollToMonth(startOfMonth(clamped).getTime(), true);
  };

  // Keyboard on the day grid: arrows move a day / week, Home/End the week, PageUp/Down a month.
  const onGridKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    if (!target.dataset.day) return;
    const current = keyToDate(Number(target.dataset.day));
    const step: Record<string, () => Date> = {
      ArrowLeft: () => new Date(current.getFullYear(), current.getMonth(), current.getDate() - 1),
      ArrowRight: () => new Date(current.getFullYear(), current.getMonth(), current.getDate() + 1),
      ArrowUp: () => new Date(current.getFullYear(), current.getMonth(), current.getDate() - 7),
      ArrowDown: () => new Date(current.getFullYear(), current.getMonth(), current.getDate() + 7),
      Home: () => new Date(current.getFullYear(), current.getMonth(), current.getDate() - ((current.getDay() + 6) % 7)),
      End: () => new Date(current.getFullYear(), current.getMonth(), current.getDate() + (6 - ((current.getDay() + 6) % 7))),
      PageUp: () => new Date(current.getFullYear(), current.getMonth() - 1, current.getDate()),
      PageDown: () => new Date(current.getFullYear(), current.getMonth() + 1, current.getDate()),
    };
    const move = step[e.key];
    if (!move) return;
    e.preventDefault();
    const next = Math.min(Math.max(dayKey(move()), min), max);
    setFocus(next);
    if (choosingRef.current) setHover(next);
    const nextDate = keyToDate(next);
    if (nextDate.getMonth() !== current.getMonth()) scrollToMonth(startOfMonth(nextDate).getTime());
    // Two frames: the month may only be rendered after the scroll.
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        const button = scroller.current?.querySelector<HTMLButtonElement>(`[data-day="${next}"]`);
        button?.focus({ preventScroll: true });
        button?.scrollIntoView?.({ block: "nearest" });
      }),
    );
  };

  // Selection as day keys; a month only gets the part that touches it.
  const a = from ? dayKey(from) : 0;
  const b = to ? dayKey(to) : choosingEnd && hover ? hover : 0;
  const lo = a && b ? Math.min(a, b) : a;
  const hi = a && b ? Math.max(a, b) : a;

  const tooLong = !!(from && to && maxDays && daysInRange(from, to) > maxDays);
  const canApply = preset === "any" || (!!from && !!to && !tooLong);
  const hint =
    preset === "any"
      ? "No date filter"
      : tooLong
        ? `Pick ${maxDays} days or fewer`
        : from && to
          ? `${formatDay(from)} – ${formatDay(to)} · ${daysInRange(from, to)} ${daysInRange(from, to) === 1 ? "day" : "days"}`
          : from
            ? "Now pick an end date"
            : "Pick a start and an end date";

  const apply = () => {
    if (!canApply) return;
    if (preset === "any") return onApply({ from: "", to: "" }, null);
    const next = { from: toYmd(from!), to: toYmd(to!) };
    onApply(next, matchPreset(next, presets));
  };

  const visible = new Date(visibleMonth);
  const firstMonth = months[0]?.getTime();
  const lastMonth = months[months.length - 1]?.getTime();
  const shiftMonth = (delta: number) => {
    const target = startOfMonth(new Date(visible.getFullYear(), visible.getMonth() + delta, 1)).getTime();
    if (target < firstMonth || target > lastMonth) return;
    setVisibleMonth(target);
    scrollToMonth(target, true);
  };

  const presetButton = (id: string, label: string, onClick: () => void) => {
    const active = preset === id;
    return (
      <button
        key={id}
        type="button"
        role="option"
        aria-selected={active}
        onClick={onClick}
        className={cn(
          "flex w-full shrink-0 items-center justify-between gap-2 whitespace-nowrap rounded-lg px-3 py-2 text-left text-sm outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)] sm:rounded-none sm:px-4",
          "max-sm:w-auto max-sm:border max-sm:border-[var(--ky-border)] max-sm:py-1.5",
          active
            ? "bg-[var(--ky-primary-subtle)] font-medium text-[var(--ky-primary-text)] max-sm:border-[var(--ky-primary-subtle-border)]"
            : "text-[var(--ky-text)] hover:bg-[var(--ky-bg-surface-sunken)]",
        )}
      >
        {label}
        {active && <Check className="size-4 max-sm:hidden" aria-hidden />}
      </button>
    );
  };

  return (
    <div
      className="flex max-h-[min(600px,var(--radix-popover-content-available-height,600px))] min-h-0 flex-col overflow-hidden"
      onKeyDown={(e) => {
        if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) apply();
      }}
    >
      <div className="flex min-h-0 flex-auto flex-col sm:flex-row">
        {/* Presets: a list beside the calendar; a row of chips on phones. */}
        <div role="listbox" aria-label="Quick ranges" className="flex shrink-0 gap-1.5 overflow-x-auto border-b border-[var(--ky-border)] p-2 sm:w-56 sm:flex-col sm:gap-0 sm:overflow-y-auto sm:overflow-x-hidden sm:border-b-0 sm:border-r sm:px-0 sm:py-2">
          {presetButton("custom", "Custom", () => {
            setPreset("custom");
            setField("from");
          })}
          <div className="hidden h-px shrink-0 bg-[var(--ky-border)] sm:my-1 sm:block" />
          {DATE_PRESETS.filter((p) => presets.includes(p.id)).map((p) => presetButton(p.id, p.label, () => choosePreset(p.id)))}
          {allowClear &&
            presetButton("any", "Any date", () => {
              setPreset("any");
              setFrom(null);
              setTo(null);
              setField("from");
            })}
        </div>

        <div className="flex min-h-0 min-w-0 flex-1 flex-col pb-1">
          <div className="flex shrink-0 items-center gap-2 px-3 pt-3">
            <DateField id={`${uid}-from`} label="Start date" value={from} active={field === "from"} onFocus={() => setField("from")} onCommit={commitField("from")} />
            <span className="text-[var(--ky-text-secondary)]" aria-hidden>
              –
            </span>
            <DateField id={`${uid}-to`} label="End date" value={to} active={field === "to"} onFocus={() => setField("to")} onCommit={commitField("to")} />
          </div>

          <div className="flex shrink-0 items-center justify-between gap-2 px-3 pt-3">
            <label className="relative inline-flex items-center">
              <span className="sr-only">Jump to month</span>
              <select
                value={visibleMonth}
                onChange={(e) => {
                  const t = Number(e.target.value);
                  setVisibleMonth(t);
                  scrollToMonth(t, true);
                }}
                className="h-8 cursor-pointer appearance-none rounded-lg bg-transparent py-0 pl-1 pr-7 text-[15px] font-semibold text-[var(--ky-text)] outline-none hover:bg-[var(--ky-bg-surface-sunken)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)] [&>option]:bg-[var(--ky-bg-surface)]"
              >
                {months.map((m) => (
                  <option key={m.getTime()} value={m.getTime()}>
                    {format(m, "MMMM yyyy")}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-1.5 size-4 text-[var(--ky-text-secondary)]" aria-hidden />
            </label>
            <div className="flex items-center">
              <button type="button" aria-label="Previous month" disabled={visibleMonth <= firstMonth} onClick={() => shiftMonth(-1)} className="grid size-8 place-items-center rounded-lg text-[var(--ky-text-secondary)] outline-none hover:bg-[var(--ky-bg-surface-sunken)] hover:text-[var(--ky-text)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)] disabled:opacity-40">
                <ChevronLeft className="size-4" />
              </button>
              <button type="button" aria-label="Next month" disabled={visibleMonth >= lastMonth} onClick={() => shiftMonth(1)} className="grid size-8 place-items-center rounded-lg text-[var(--ky-text-secondary)] outline-none hover:bg-[var(--ky-bg-surface-sunken)] hover:text-[var(--ky-text)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)] disabled:opacity-40">
                <ChevronRight className="size-4" />
              </button>
            </div>
          </div>

          <div className="mx-3 grid shrink-0 grid-cols-7 border-b border-[var(--ky-border)] pb-1.5 pt-1" aria-hidden>
            {DOW.map((d, i) => (
              <span key={i} title={DOW_FULL[i]} className="text-center text-xs font-medium text-[var(--ky-text-secondary)]">
                {d}
              </span>
            ))}
          </div>

          <div
            ref={scroller}
            onScroll={onScroll}
            onKeyDown={onGridKey}
            onMouseLeave={() => setHover(0)}
            className="relative min-h-[140px] flex-[0_1_340px] overflow-y-auto overscroll-contain"
          >
            <div style={{ height: layout.total, position: "relative" }}>
            {months.slice(first, last + 1).map((m, n) => {
              const start = dayKey(m);
              const end = start + 30; // day 31 of the month (keys are yyyymmdd)
              const touches = lo && hi >= start && lo <= end;
              const focusHere = focus >= start && focus <= end ? focus : 0;
              return (
                <Month
                  key={m.getTime()}
                  monthTime={m.getTime()}
                  offset={layout.offsets[first + n]}
                  from={touches ? lo : 0}
                  to={touches ? hi : 0}
                  min={min}
                  max={max}
                  today={today >= start && today <= end ? today : 0}
                  focus={focusHere}
                  onPick={onPick}
                  onHover={onHover}
                />
              );
            })}
            </div>
          </div>
        </div>
      </div>

      <div className="flex shrink-0 flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-[var(--ky-border)] px-4 py-3">
        <p className={cn("min-w-0 text-sm", tooLong ? "text-[var(--ky-danger)]" : "text-[var(--ky-text-secondary)]")} aria-live="polite">
          {hint}
        </p>
        <div className="ml-auto flex items-center gap-2">
          <button type="button" onClick={onCancel} className="h-9 rounded-lg px-3 text-sm font-medium text-[var(--ky-text)] outline-none hover:bg-[var(--ky-bg-surface-sunken)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]">
            Cancel
          </button>
          <button
            type="button"
            onClick={apply}
            disabled={!canApply}
            className="h-9 rounded-lg bg-[var(--ky-brand-solid)] px-4 text-sm font-semibold text-[var(--ky-brand-on-solid)] outline-none hover:bg-[var(--ky-primary-hover)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            Apply
          </button>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ trigger */

const ALL_PRESETS = DATE_PRESETS.map((p) => p.id);

export function KyraDateRangePicker({
  value,
  onChange,
  emptyLabel = "Any date",
  allowClear = false,
  presets = ALL_PRESETS,
  minDate,
  maxDate,
  maxDays,
  align = "start",
  label = "Date range",
  className,
  triggerClassName,
  activeClassName,
}: KyraDateRangePickerProps) {
  const [open, setOpen] = useState(false);
  // Today is re-read whenever the picker opens, so a page left open overnight moves on.
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    if (open) setNow(new Date());
  }, [open]);
  const max = useMemo(() => maxDate ?? new Date(now.getFullYear(), now.getMonth(), now.getDate()), [maxDate, now]);
  const min = useMemo(() => minDate ?? startOfMonth(subMonths(max, 59)), [minDate, max]);
  const text = rangeLabel(value, emptyLabel, presets, now);
  const isSet = !!(value.from || value.to);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <div className={cn("relative inline-flex", className)}>
        <PopoverTrigger asChild>
          <button
            type="button"
            aria-label={`${label}: ${text}`}
            className={cn(
              "inline-flex h-9 min-w-0 items-center gap-2 rounded-lg border border-[var(--ky-border)] bg-[var(--ky-bg-surface)] px-3 text-sm font-medium text-[var(--ky-text)] outline-none transition-colors hover:bg-[var(--ky-bg-surface-sunken)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)] data-[state=open]:border-[var(--ky-brand-solid)] data-[state=open]:ring-1 data-[state=open]:ring-[var(--ky-brand-solid)]",
              allowClear && isSet && "pr-8",
              triggerClassName,
              isSet && activeClassName,
            )}
          >
            <CalendarDays className="size-4 shrink-0 text-[var(--ky-text-secondary)]" aria-hidden />
            <span className={cn("truncate", !isSet && !value.from && emptyLabel === text && "text-[var(--ky-text-secondary)]")}>{text}</span>
            {!(allowClear && isSet) && <ChevronDown className={cn("size-4 shrink-0 text-[var(--ky-text-secondary)] transition-transform", open && "rotate-180")} aria-hidden />}
          </button>
        </PopoverTrigger>
        {allowClear && isSet && (
          <button
            type="button"
            aria-label={`Clear ${label.toLowerCase()}`}
            onClick={() => onChange({ from: "", to: "" }, null)}
            className="absolute right-1.5 top-1/2 grid size-6 -translate-y-1/2 place-items-center rounded-md text-[var(--ky-text-secondary)] outline-none hover:bg-[var(--ky-bg-surface-sunken)] hover:text-[var(--ky-text)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]"
          >
            <X className="size-3.5" />
          </button>
        )}
      </div>
      <PopoverContent
        align={align}
        sideOffset={6}
        collisionPadding={8}
        avoidCollisions
        sticky="always"
        onOpenAutoFocus={(e) => e.preventDefault()}
        className="w-[min(760px,calc(100vw-16px))] overflow-hidden rounded-2xl border-[var(--ky-border)] bg-[var(--ky-bg-surface-raised)] p-0 text-[var(--ky-text)] shadow-[var(--ky-shadow-xl)]"
      >
        {open && (
          <Panel
            value={value}
            presets={presets}
            allowClear={allowClear}
            minDate={min}
            maxDate={max}
            maxDays={maxDays}
            onCancel={() => setOpen(false)}
            onApply={(next, preset) => {
              setOpen(false);
              onChange(next, preset);
            }}
          />
        )}
      </PopoverContent>
    </Popover>
  );
}
