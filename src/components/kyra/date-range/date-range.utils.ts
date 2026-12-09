import {
  addDays,
  differenceInCalendarDays,
  endOfMonth,
  format,
  isValid,
  parse,
  startOfMonth,
  startOfWeek,
  subDays,
  subMonths,
} from "date-fns";

/**
 * Date range picker maths (Google Ads style presets). Days are plain calendar days,
 * "YYYY-MM-DD", in the browser's zone: what the user sees is what gets sent.
 */

export type DateRangeValue = { from: string; to: string };

export type DatePresetId =
  | "today"
  | "yesterday"
  | "this_week"
  | "7d"
  | "last_week"
  | "14d"
  | "this_month"
  | "30d"
  | "last_month"
  | "90d";

export const WEEK_STARTS_ON = 1 as const; // Monday

export const toYmd = (date: Date) => format(date, "yyyy-MM-dd");

/** "2026-12-09" → local midnight. Invalid → null. */
export function fromYmd(value?: string | null): Date | null {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = parse(value, "yyyy-MM-dd", new Date());
  return isValid(date) ? date : null;
}

const day = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

export const DATE_PRESETS: { id: DatePresetId; label: string; range: (now: Date) => { from: Date; to: Date } }[] = [
  { id: "today", label: "Today", range: (now) => ({ from: day(now), to: day(now) }) },
  { id: "yesterday", label: "Yesterday", range: (now) => ({ from: subDays(day(now), 1), to: subDays(day(now), 1) }) },
  { id: "this_week", label: "This week (Mon – Today)", range: (now) => ({ from: startOfWeek(now, { weekStartsOn: WEEK_STARTS_ON }), to: day(now) }) },
  { id: "7d", label: "Last 7 days", range: (now) => ({ from: subDays(day(now), 6), to: day(now) }) },
  {
    id: "last_week",
    label: "Last week (Mon – Sun)",
    range: (now) => {
      const from = subDays(startOfWeek(now, { weekStartsOn: WEEK_STARTS_ON }), 7);
      return { from, to: addDays(from, 6) };
    },
  },
  { id: "14d", label: "Last 14 days", range: (now) => ({ from: subDays(day(now), 13), to: day(now) }) },
  { id: "this_month", label: "This month", range: (now) => ({ from: startOfMonth(now), to: day(now) }) },
  { id: "30d", label: "Last 30 days", range: (now) => ({ from: subDays(day(now), 29), to: day(now) }) },
  {
    id: "last_month",
    label: "Last month",
    range: (now) => {
      const last = subMonths(now, 1);
      return { from: startOfMonth(last), to: day(endOfMonth(last)) };
    },
  },
  { id: "90d", label: "Last 90 days", range: (now) => ({ from: subDays(day(now), 89), to: day(now) }) },
];

export function presetRange(id: DatePresetId, now = new Date()): DateRangeValue {
  const preset = DATE_PRESETS.find((p) => p.id === id);
  if (!preset) return { from: "", to: "" };
  const { from, to } = preset.range(now);
  return { from: toYmd(from), to: toYmd(to) };
}

/** The preset that produces exactly this range today, if any. */
export function matchPreset(value: DateRangeValue, ids: DatePresetId[] = DATE_PRESETS.map((p) => p.id), now = new Date()) {
  if (!value.from || !value.to) return null;
  return ids.find((id) => {
    const range = presetRange(id, now);
    return range.from === value.from && range.to === value.to;
  }) ?? null;
}

const FORMATS = ["d MMM yyyy", "d MMMM yyyy", "dd/MM/yyyy", "d/M/yyyy", "dd-MM-yyyy", "d-M-yyyy", "yyyy-MM-dd", "d MMM yy", "dd/MM/yy", "d MMM", "d/M"];

/** What people type: "9 Dec 2026", "09/12/2026", "2026-12-09", "9 Dec" (this year). Day first, as in India. */
export function parseTypedDate(text: string, now = new Date()): Date | null {
  const value = text.trim().replace(/\s+/g, " ").replace(/,/g, "");
  if (!value) return null;
  for (const pattern of FORMATS) {
    const date = parse(value, pattern, now);
    if (isValid(date) && date.getFullYear() > 1900 && date.getFullYear() < 2200) return day(date);
  }
  return null;
}

export const formatDay = (date: Date | null) => (date ? format(date, "d MMM yyyy") : "");

/** Trigger label: preset name, "1 – 9 Dec 2026", "28 Nov – 9 Dec 2026", or the empty label. */
export function rangeLabel(value: DateRangeValue, emptyLabel = "Any date", presets: DatePresetId[] = DATE_PRESETS.map((p) => p.id), now = new Date()) {
  const preset = matchPreset(value, presets, now);
  if (preset) return DATE_PRESETS.find((p) => p.id === preset)!.label.replace(/ \(.*\)$/, "");
  const from = fromYmd(value.from);
  const to = fromYmd(value.to);
  if (!from && !to) return emptyLabel;
  if (from && !to) return `From ${formatDay(from)}`;
  if (!from && to) return `Until ${formatDay(to)}`;
  if (toYmd(from!) === toYmd(to!)) return formatDay(from);
  const sameYear = from!.getFullYear() === to!.getFullYear();
  const sameMonth = sameYear && from!.getMonth() === to!.getMonth();
  if (sameMonth) return `${format(from!, "d")} – ${formatDay(to)}`;
  if (sameYear) return `${format(from!, "d MMM")} – ${formatDay(to)}`;
  return `${formatDay(from)} – ${formatDay(to)}`;
}

export const daysInRange = (from: Date, to: Date) => differenceInCalendarDays(to, from) + 1;

/** Months from `min` to `max` (inclusive), as the first day of each. */
export function monthsBetween(min: Date, max: Date) {
  const out: Date[] = [];
  let cursor = startOfMonth(min);
  const last = startOfMonth(max).getTime();
  while (cursor.getTime() <= last && out.length < 600) {
    out.push(cursor);
    cursor = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1);
  }
  return out;
}

/** Leading blanks before the 1st in a Monday-first week. */
export const leadingBlanks = (monthStart: Date) => (monthStart.getDay() + 6) % 7;
