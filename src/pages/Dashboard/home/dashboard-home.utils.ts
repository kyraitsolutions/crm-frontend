import { formatCompact, formatFull } from "@/utils/number-format";

/** Shared classes and formatters for the dashboard home (Figma "N4 Dashboard"). */

export const CARD = "rounded-2xl border border-[var(--ky-border)] bg-[var(--ky-bg-surface)]";
export const CARD_TITLE = "text-[15px] font-semibold text-[var(--ky-text)]";
export const MUTED = "text-[var(--ky-text-secondary)]";

const oneDecimal = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 1 });

/** 8,240 in full; from 1 lakh short, in the viewer's style: "1.2L" / "3.4Cr" (India), "124.8K" / "2.1B". */
export const formatCount = (value: number | null | undefined) => (value == null ? "—" : formatCompact(value));

/** Exact value for tooltips and screen readers: "1,24,800". */
export const formatExact = (value: number | null | undefined) => (value == null ? "" : formatFull(value));

export const formatPercent = (value: number | null | undefined) => (value == null ? "—" : `${oneDecimal.format(value)}%`);

/** 138000 ms → "2m 18s"; 45000 → "45s"; 3.9 h → "3h 54m". */
export function formatDuration(ms: number | null | undefined) {
  if (ms == null) return "—";
  const seconds = Math.max(0, Math.round(ms / 1000));
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ${seconds % 60}s`;
  const hours = Math.floor(minutes / 60);
  if (hours < 48) return `${hours}h ${minutes % 60}m`;
  return `${Math.floor(hours / 24)}d ${hours % 24}h`;
}

export type ChangeTone = "good" | "bad" | "flat" | "none";

/** Most numbers are better going up; response time is better going down. */
export function changeTone(change: number | null, lowerIsBetter = false): ChangeTone {
  if (change == null) return "none";
  if (change === 0) return "flat";
  return change > 0 !== lowerIsBetter ? "good" : "bad";
}

export function formatChange(change: number | null, unit: "%" | "pts" = "%") {
  if (change == null) return "";
  const size = oneDecimal.format(Math.abs(change));
  return unit === "pts" ? `${size} pts` : `${size}%`;
}

/** "2026-12-09" → "9 Dec" (read as a calendar day, never shifted by the time zone). */
export function shortDay(isoDay: string) {
  const [y, m, d] = isoDay.split("-").map(Number);
  return new Date(Date.UTC(y, (m || 1) - 1, d || 1)).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}

/** "3 min ago" style label for list rows. */
export function timeAgo(iso: string | undefined, now = Date.now()) {
  if (!iso) return "";
  const diff = Math.max(0, now - new Date(iso).getTime());
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} d ago`;
  return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

export const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/** Two-hour block 0–11 → "10 am–12 pm". */
export function blockLabel(block: number) {
  const hour = (h: number) => {
    const h12 = h % 12 === 0 ? 12 : h % 12;
    return `${h12} ${h < 12 || h === 24 ? "am" : "pm"}`;
  };
  return `${hour(block * 2)}–${hour(block * 2 + 2)}`;
}

/** The busiest cell, for the sentence under the heatmap. */
export function busiestCell(grid: number[][]) {
  let best: { day: number; block: number; count: number } | null = null;
  grid.forEach((row, day) =>
    row.forEach((count, block) => {
      if (count > 0 && (!best || count > best.count)) best = { day, block, count };
    }),
  );
  return best as { day: number; block: number; count: number } | null;
}

export const initialsOf = (name?: string) =>
  (name || "?")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("") || "?";
