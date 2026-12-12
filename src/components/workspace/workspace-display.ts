import { cn } from "@/lib/utils";

// Shared by the workspace picker (Figma N1) and Settings › Workspaces: card tile colours,
// initials, plan badge and the "N members · Active today" line.

export type TWorkspaceSummary = { id: string; memberCount: number; plan: string | null; lastActiveAt: string | null };

export const WORKSPACE_TILES = [
  "bg-[var(--ky-primary-subtle)] text-[var(--ky-primary-text)]",
  "bg-[var(--ky-info-bg)] text-[var(--ky-info)]",
  "bg-[color-mix(in_oklab,#7c3aed_12%,var(--ky-bg-surface))] text-[#7c3aed] dark:text-[#a78bfa]",
];

export const initials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w.charAt(0).toUpperCase())
    .join("") || "W";

/** "Active today", "Active yesterday", "Active 3 days ago", "Active 2 months ago". */
export function activeLabel(iso: string | null | undefined, now = new Date()) {
  if (!iso) return null;
  const then = new Date(iso);
  if (Number.isNaN(then.getTime())) return null;
  const day = (d: Date) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  const days = Math.max(0, Math.round((day(now) - day(then)) / 86_400_000));
  if (days === 0) return "Active today";
  if (days === 1) return "Active yesterday";
  if (days < 30) return `Active ${days} days ago`;
  const months = Math.round(days / 30);
  if (months < 12) return `Active ${months} ${months === 1 ? "month" : "months"} ago`;
  const years = Math.round(days / 365);
  return `Active ${years} ${years === 1 ? "year" : "years"} ago`;
}

/** "12 members", "Active today" (only the parts we know). */
export const workspaceMeta = (s: TWorkspaceSummary | undefined) =>
  [s ? `${s.memberCount} ${s.memberCount === 1 ? "member" : "members"}` : null, activeLabel(s?.lastActiveAt)].filter(Boolean) as string[];

export const planBadgeClass = (plan: string) =>
  cn(
    "rounded-full px-3.5 py-1 text-xs font-medium",
    /trial/i.test(plan)
      ? "bg-[var(--ky-warning-bg)] text-[var(--ky-warning)]"
      : /pro|business|enterprise|growth/i.test(plan)
        ? "bg-[var(--ky-info-bg)] text-[var(--ky-info)]"
        : "bg-[var(--ky-bg-surface-sunken)] text-[var(--ky-text-secondary)]",
  );
