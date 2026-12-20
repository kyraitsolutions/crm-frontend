import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp } from "lucide-react";
import { format } from "date-fns";
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";

import { cn } from "@/lib/utils";

/**
 * KyraCRM date + time picker (inline panel). Our own month calendar and time steppers, so
 * it looks and behaves the same in every browser: never use the native date/time inputs.
 *
 * - Calendar: Monday-first month grid, previous/next month, days before `min` disabled.
 *   Keys: arrows (day / week), Home/End (week), PageUp/PageDown (month), Enter/Space.
 * - Time: hour and minute steppers (tap ▲/▼, arrow keys or type digits), AM/PM, quick slots.
 * Picking a day keeps the chosen time (10:00 AM when none yet, or the next free slot today).
 */

export type KyraDateTimePickerProps = {
  value: Date | null;
  onChange: (value: Date) => void;
  /** Earliest allowed moment (days before it are disabled; earlier times are flagged). */
  min?: Date;
  /** Latest allowed day (days after it are disabled), e.g. today for "when did this happen". */
  max?: Date;
  /** Minutes per ▲/▼ step and between quick slots' rounding. */
  minuteStep?: number;
  /** false: a date-only calendar (the time is kept as it is, 00:00 for a new value). */
  showTime?: boolean;
  className?: string;
};

const WEEKDAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];
const SLOTS = [9, 12, 15, 18]; // quick times (24h)

const dayStart = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const sameDay = (a: Date, b: Date) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const monthStart = (d: Date) => new Date(d.getFullYear(), d.getMonth(), 1);
const withTime = (day: Date, h: number, m: number) => new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, m, 0, 0);

/** Next slot after `now`, rounded up to the step (e.g. 14:07 → 14:15). */
export function nextSlot(now: Date, step = 15) {
  const m = now.getHours() * 60 + now.getMinutes() + 1;
  const up = Math.ceil(m / step) * step;
  return { h: Math.floor(up / 60), m: up % 60 };
}

/** Time for a newly picked day: keep the current time; else 10:00, or the next slot if today is past that. */
export function timeForDay(day: Date, current: Date | null, min: Date | undefined, step = 15) {
  if (current) return { h: current.getHours(), m: current.getMinutes() };
  if (min && sameDay(day, min) && min.getHours() * 60 + min.getMinutes() >= 10 * 60) {
    const s = nextSlot(min, step);
    return s.h >= 24 ? { h: 23, m: 60 - step } : s;
  }
  return { h: 10, m: 0 };
}

export function KyraDateTimePicker({ value, onChange, min, max, minuteStep = 15, showTime = true, className }: KyraDateTimePickerProps) {
  const today = useMemo(() => dayStart(new Date()), []);
  const minDay = min ? dayStart(min) : null;
  const maxDay = max ? dayStart(max) : null;
  const [month, setMonth] = useState(() => monthStart(value ?? min ?? today));
  const [focusDay, setFocusDay] = useState(() => dayStart(value ?? min ?? today));
  const grid = useRef<HTMLDivElement>(null);
  const moveFocus = useRef(false);

  // Follow outside changes (e.g. a quick choice) to the right month.
  useEffect(() => {
    if (!value) return;
    setMonth(monthStart(value));
    setFocusDay(dayStart(value));
  }, [value?.getFullYear(), value?.getMonth(), value?.getDate()]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!moveFocus.current) return;
    moveFocus.current = false;
    grid.current?.querySelector<HTMLButtonElement>(`[data-day="${focusDay.getTime()}"]`)?.focus();
  }, [focusDay, month]);

  const blanks = (month.getDay() + 6) % 7;
  const count = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  // One day is tabbable: the focused day, or the first enabled day of a month paged to.
  const focusInMonth = focusDay.getMonth() === month.getMonth() && focusDay.getFullYear() === month.getFullYear();
  const firstEnabled = (minDay && monthStart(minDay).getTime() === month.getTime() ? minDay : month).getTime();
  const canPrev = !minDay || monthStart(minDay).getTime() < month.getTime();
  const canNext = !maxDay || monthStart(maxDay).getTime() > month.getTime();

  const pickDay = (day: Date) => {
    if ((minDay && day < minDay) || (maxDay && day > maxDay)) return;
    const t = showTime ? timeForDay(day, value, min, minuteStep) : { h: value?.getHours() ?? 0, m: value?.getMinutes() ?? 0 };
    onChange(withTime(day, t.h, t.m));
  };

  const onGridKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const moves: Record<string, () => Date> = {
      ArrowLeft: () => addDays(focusDay, -1),
      ArrowRight: () => addDays(focusDay, 1),
      ArrowUp: () => addDays(focusDay, -7),
      ArrowDown: () => addDays(focusDay, 7),
      Home: () => addDays(focusDay, -((focusDay.getDay() + 6) % 7)),
      End: () => addDays(focusDay, 6 - ((focusDay.getDay() + 6) % 7)),
      PageUp: () => new Date(focusDay.getFullYear(), focusDay.getMonth() - 1, focusDay.getDate()),
      PageDown: () => new Date(focusDay.getFullYear(), focusDay.getMonth() + 1, focusDay.getDate()),
    };
    const move = moves[e.key];
    if (!move) return;
    e.preventDefault();
    let next = move();
    if (minDay && next < minDay) next = minDay;
    if (maxDay && next > maxDay) next = maxDay;
    moveFocus.current = true;
    setFocusDay(next);
    if (next.getMonth() !== month.getMonth() || next.getFullYear() !== month.getFullYear()) setMonth(monthStart(next));
  };

  // Time
  const hours24 = value?.getHours() ?? 10;
  const minutes = value?.getMinutes() ?? 0;
  const baseDay = value ? dayStart(value) : (minDay ?? today);
  const setTime = (h: number, m: number) => onChange(withTime(baseDay, ((h % 24) + 24) % 24, ((m % 60) + 60) % 60));
  const tooEarly = !!(value && min && value.getTime() < min.getTime() - 30_000);

  return (
    <div className={cn("select-none text-[var(--ky-text)]", className)}>
      {/* Month */}
      <div className="flex items-center justify-between">
        <p className="text-sm font-semibold" aria-live="polite">
          {format(month, "MMMM yyyy")}
        </p>
        <div className="flex gap-1">
          <button
            type="button"
            disabled={!canPrev}
            onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}
            aria-label="Previous month"
            className="grid size-8 place-items-center rounded-lg text-[var(--ky-text-secondary)] outline-none hover:bg-[var(--ky-bg-surface-sunken)] hover:text-[var(--ky-text)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)] disabled:pointer-events-none disabled:opacity-35"
          >
            <ChevronLeft className="size-4" />
          </button>
          <button
            type="button"
            disabled={!canNext}
            onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}
            aria-label="Next month"
            className="grid size-8 place-items-center rounded-lg text-[var(--ky-text-secondary)] outline-none hover:bg-[var(--ky-bg-surface-sunken)] hover:text-[var(--ky-text)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)] disabled:pointer-events-none disabled:opacity-35"
          >
            <ChevronRight className="size-4" />
          </button>
        </div>
      </div>

      {/* Days */}
      <div className="mt-2 grid grid-cols-7 text-center text-[11px] font-semibold uppercase tracking-wide text-[var(--ky-text-secondary)]" aria-hidden>
        {WEEKDAYS.map((d) => (
          <span key={d} className="py-1">
            {d}
          </span>
        ))}
      </div>
      <div ref={grid} role="grid" aria-label={format(month, "MMMM yyyy")} onKeyDown={onGridKey} className="grid grid-cols-7 gap-y-0.5">
        {Array.from({ length: blanks }, (_, i) => (
          <span key={`b${i}`} aria-hidden />
        ))}
        {Array.from({ length: count }, (_, i) => {
          const day = new Date(month.getFullYear(), month.getMonth(), i + 1);
          const disabled = (!!minDay && day < minDay) || (!!maxDay && day > maxDay);
          const selected = !!value && sameDay(day, value);
          const isToday = sameDay(day, today);
          const focusable = focusInMonth ? sameDay(day, focusDay) : day.getTime() === firstEnabled;
          return (
            <div key={i} role="gridcell" aria-selected={selected || undefined} className="flex justify-center">
              <button
                type="button"
                data-day={day.getTime()}
                tabIndex={focusable ? 0 : -1}
                disabled={disabled}
                onClick={() => {
                  setFocusDay(day);
                  pickDay(day);
                }}
                aria-label={`${format(day, "EEEE d MMMM yyyy")}${isToday ? ", today" : ""}`}
                aria-current={isToday ? "date" : undefined}
                aria-pressed={selected}
                className={cn(
                  "grid size-9 place-items-center rounded-full text-sm tabular-nums outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]",
                  disabled
                    ? "cursor-not-allowed text-[var(--ky-text-disabled,var(--ky-text-secondary))] opacity-45"
                    : selected
                      ? "bg-[var(--ky-brand-solid)] font-semibold text-[var(--ky-brand-on-solid)]"
                      : "hover:bg-[var(--ky-bg-surface-sunken)]",
                  isToday && !selected && "font-semibold text-[var(--ky-primary-text)] ring-1 ring-inset ring-[var(--ky-primary-subtle-border,var(--ky-border))]",
                )}
              >
                {i + 1}
              </button>
            </div>
          );
        })}
      </div>

      {/* Time */}
      {showTime && (
        <div className="mt-3 border-t border-[var(--ky-border)] pt-3">
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-semibold text-[var(--ky-text-secondary)]">Time</span>
            <TimeSteppers hours={hours24} minutes={minutes} minuteStep={minuteStep} onChange={setTime} />
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {SLOTS.map((h) => {
              const on = !!value && hours24 === h && minutes === 0;
              return (
                <button
                  key={h}
                  type="button"
                  onClick={() => setTime(h, 0)}
                  aria-pressed={on}
                  className={cn(
                    "h-7 rounded-lg border px-2 text-xs font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]",
                    on ? "border-[var(--ky-brand-solid)] bg-[var(--ky-primary-subtle)] text-[var(--ky-primary-text)]" : "border-[var(--ky-border)] text-[var(--ky-text-secondary)] hover:text-[var(--ky-text)]",
                  )}
                >
                  {format(withTime(today, h, 0), "h:mm a")}
                </button>
              );
            })}
          </div>
          {tooEarly && (
            <p role="alert" className="mt-2 text-xs font-medium text-[var(--ky-danger,#dc2626)]">
              That time has passed. Pick a later time.
            </p>
          )}
        </div>
      )}
    </div>
  );
}

/** Hour : minute steppers and AM/PM, on a 24h value. Shared by the date-time picker and KyraTimeField. */
export function TimeSteppers({ hours, minutes, minuteStep = 15, onChange, disabled }: { hours: number; minutes: number; minuteStep?: number; onChange: (h: number, m: number) => void; disabled?: boolean }) {
  const pm = hours >= 12;
  const hour12 = hours % 12 === 0 ? 12 : hours % 12;
  const set = (h: number, m: number) => onChange(((h % 24) + 24) % 24, ((m % 60) + 60) % 60);
  return (
    <div className={cn("flex items-center gap-1.5", disabled && "pointer-events-none opacity-50")}>
      <Stepper
        label="Hour"
        value={hour12}
        display={String(hour12)}
        min={1}
        max={12}
        onStep={(d) => set(hours + d, minutes)}
        onType={(n) => n >= 1 && n <= 12 && set((n % 12) + (pm ? 12 : 0), minutes)}
      />
      <span className="pb-0.5 text-lg font-semibold text-[var(--ky-text-secondary)]" aria-hidden>
        :
      </span>
      <Stepper
        label="Minute"
        value={minutes}
        display={String(minutes).padStart(2, "0")}
        min={0}
        max={59}
        onStep={(d) => {
          // ▲ snaps up to the next step, ▼ down to the previous one.
          const next = d > 0 ? Math.floor(minutes / minuteStep) * minuteStep + minuteStep : Math.ceil(minutes / minuteStep) * minuteStep - minuteStep;
          set(hours + Math.floor(next / 60), next);
        }}
        onType={(n) => n >= 0 && n <= 59 && set(hours, n)}
      />
      <div role="radiogroup" aria-label="AM or PM" className="ml-1 flex rounded-lg bg-[var(--ky-bg-surface-sunken)] p-0.5">
        {(["AM", "PM"] as const).map((p) => {
          const on = (p === "PM") === pm;
          return (
            <button
              key={p}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => !on && set(hours + (p === "PM" ? 12 : -12), minutes)}
              className={cn(
                "h-7 rounded-md px-2 text-xs font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]",
                on ? "bg-[var(--ky-bg-surface)] text-[var(--ky-text)] shadow-sm" : "text-[var(--ky-text-secondary)] hover:text-[var(--ky-text)]",
              )}
            >
              {p}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** ▲ value ▼ — tap, arrow keys, or type digits (two at most). */
function Stepper({ label, value, display, min, max, onStep, onType }: { label: string; value: number; display: string; min: number; max: number; onStep: (delta: number) => void; onType: (n: number) => void }) {
  const typed = useRef<{ text: string; at: number }>({ text: "", at: 0 });
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      e.preventDefault();
      onStep(e.key === "ArrowUp" ? 1 : -1);
      return;
    }
    if (/^\d$/.test(e.key)) {
      e.preventDefault();
      const now = Date.now();
      const text = now - typed.current.at < 1200 && typed.current.text.length < 2 ? typed.current.text + e.key : e.key;
      typed.current = { text, at: now };
      onType(Number(text));
    }
  };
  const btn = "grid h-5 w-10 place-items-center rounded-md text-[var(--ky-text-secondary)] outline-none hover:bg-[var(--ky-bg-surface-sunken)] hover:text-[var(--ky-text)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]";
  return (
    <div className="flex flex-col items-center">
      <button type="button" tabIndex={-1} aria-label={`${label} up`} onClick={() => onStep(1)} className={btn}>
        <ChevronUp className="size-3.5" />
      </button>
      <div
        role="spinbutton"
        tabIndex={0}
        aria-label={label}
        aria-valuenow={value}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuetext={display}
        onKeyDown={onKey}
        className="grid h-8 w-10 place-items-center rounded-lg border border-[var(--ky-border)] bg-[var(--ky-bg-surface)] text-sm font-semibold tabular-nums outline-none focus-visible:border-[var(--ky-brand-solid)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]"
      >
        {display}
      </div>
      <button type="button" tabIndex={-1} aria-label={`${label} down`} onClick={() => onStep(-1)} className={btn}>
        <ChevronDown className="size-3.5" />
      </button>
    </div>
  );
}
