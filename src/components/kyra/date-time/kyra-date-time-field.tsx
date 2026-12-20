import { CalendarClock, CalendarDays, Clock, X } from "lucide-react";
import { format } from "date-fns";
import { useState } from "react";

import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

import { KyraDateTimePicker, TimeSteppers } from "./kyra-date-time-picker";

/**
 * Form fields built on the Kyra calendar: a button that shows the value and opens the picker in
 * a popover. Use these instead of <input type="date | datetime-local | time"> everywhere.
 */

const TRIGGER =
  "flex h-10 w-full min-w-0 items-center gap-2 rounded-lg border border-[var(--ky-border)] bg-[var(--ky-bg-surface)] px-3 text-left text-sm text-[var(--ky-text)] outline-none transition-colors hover:border-[var(--ky-border-strong,var(--ky-border))] focus-visible:border-[var(--ky-brand-solid)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)] disabled:cursor-not-allowed disabled:opacity-50 data-[state=open]:border-[var(--ky-brand-solid)]";

const PANEL = "w-[312px] max-w-[calc(100vw-24px)] overflow-y-auto rounded-xl border border-[var(--ky-border)] bg-[var(--ky-bg-surface)] p-3 text-[var(--ky-text)] shadow-lg";

const DONE =
  "h-8 rounded-lg bg-[var(--ky-brand-solid)] px-3 text-xs font-semibold text-[var(--ky-brand-on-solid)] outline-none hover:opacity-90 focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]";

export type KyraDateTimeFieldProps = {
  value: Date | null;
  onChange: (value: Date | null) => void;
  /** false: date only. */
  showTime?: boolean;
  min?: Date;
  /** Latest allowed day. */
  max?: Date;
  placeholder?: string;
  /** Accessible name, e.g. "Send at". */
  label: string;
  /** Show a × to empty the field. */
  allowClear?: boolean;
  disabled?: boolean;
  className?: string;
  id?: string;
};

export function KyraDateTimeField({ value, onChange, showTime = true, min, max, placeholder, label, allowClear, disabled, className, id }: KyraDateTimeFieldProps) {
  const [open, setOpen] = useState(false);
  const Icon = showTime ? CalendarClock : CalendarDays;
  const text = value ? format(value, showTime ? "d MMM yyyy, h:mm a" : "d MMM yyyy") : (placeholder ?? (showTime ? "Pick a date and time" : "Pick a date"));
  return (
    <div className={cn("relative", className)}>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button id={id} type="button" disabled={disabled} aria-label={value ? `${label}: ${text}` : label} className={cn(TRIGGER, allowClear && value && "pr-9")}>
            <Icon className="size-4 shrink-0 text-[var(--ky-text-secondary)]" aria-hidden />
            <span className={cn("truncate", !value && "text-[var(--ky-text-secondary)]")}>{text}</span>
          </button>
        </PopoverTrigger>
        <PopoverContent align="start" collisionPadding={12} className={cn(PANEL, "max-h-[var(--radix-popover-content-available-height)]")}>
          <KyraDateTimePicker value={value} onChange={(next) => { onChange(next); if (!showTime) setOpen(false); }} min={min} max={max} showTime={showTime} />
          {showTime && (
            <div className="mt-3 flex justify-end">
              <button type="button" onClick={() => setOpen(false)} className={DONE}>
                Done
              </button>
            </div>
          )}
        </PopoverContent>
      </Popover>
      {allowClear && value && !disabled && (
        <button
          type="button"
          onClick={() => onChange(null)}
          aria-label={`Clear ${label.toLowerCase()}`}
          className="absolute right-2 top-1/2 grid size-6 -translate-y-1/2 place-items-center rounded-md text-[var(--ky-text-secondary)] outline-none hover:bg-[var(--ky-bg-surface-sunken)] hover:text-[var(--ky-text)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]"
        >
          <X className="size-3.5" />
        </button>
      )}
    </div>
  );
}

/** Local "yyyy-MM-ddTHH:mm" / "yyyy-MM-dd" strings (what forms used to keep from native inputs) ⇄ Date. */
export const parseLocalDateTime = (value: string | null | undefined) => {
  const match = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/.exec(value || "");
  return match ? new Date(+match[1], +match[2] - 1, +match[3], +(match[4] ?? 0), +(match[5] ?? 0)) : null;
};
export const toLocalDateTime = (value: Date | null) => (value ? format(value, "yyyy-MM-dd'T'HH:mm") : "");
export const toLocalDate = (value: Date | null) => (value ? format(value, "yyyy-MM-dd") : "");

/** "HH:mm" (24h) ⇄ hours and minutes. */
export const parseHm = (value: string | null | undefined, fallback = "09:00") => {
  const match = /^(\d{1,2}):(\d{2})/.exec(value || fallback) ?? /^(\d{1,2}):(\d{2})/.exec(fallback)!;
  return { h: Math.min(23, Number(match[1])), m: Math.min(59, Number(match[2])) };
};
export const toHm = (h: number, m: number) => `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
const hmLabel = (h: number, m: number) => format(new Date(2000, 0, 1, h, m), "h:mm a");

export type KyraTimeFieldProps = {
  /** "HH:mm", 24h, as the API stores it. */
  value: string;
  onChange: (value: string) => void;
  label: string;
  minuteStep?: number;
  disabled?: boolean;
  className?: string;
  /** Shown while value is empty. */
  fallback?: string;
};

export function KyraTimeField({ value, onChange, label, minuteStep = 15, disabled, className, fallback = "09:00" }: KyraTimeFieldProps) {
  const [open, setOpen] = useState(false);
  const { h, m } = parseHm(value, fallback);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button type="button" disabled={disabled} aria-label={`${label}: ${hmLabel(h, m)}`} className={cn(TRIGGER, className)}>
          <Clock className="size-4 shrink-0 text-[var(--ky-text-secondary)]" aria-hidden />
          <span className="tabular-nums">{hmLabel(h, m)}</span>
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" collisionPadding={12} className={cn(PANEL, "w-auto")}>
        <p className="mb-2 text-xs font-semibold text-[var(--ky-text-secondary)]">{label}</p>
        <TimeSteppers hours={h} minutes={m} minuteStep={minuteStep} onChange={(hh, mm) => onChange(toHm(hh, mm))} />
        <div className="mt-3 flex justify-end">
          <button type="button" onClick={() => setOpen(false)} className={DONE}>
            Done
          </button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
