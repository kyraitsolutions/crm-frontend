import { Ban, Check, Circle, CircleAlert, Clock3, Pause, type LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";

// How templates read in Settings › WhatsApp (Figma N7 "Template status badges"): one badge per
// WhatsApp status, category / type / language in words.

const BADGE: Record<string, { label: string; icon: LucideIcon; className: string }> = {
  APPROVED: { label: "Approved", icon: Check, className: "bg-[var(--ky-success-bg)] text-[var(--ky-success)]" },
  PENDING: { label: "In review", icon: Clock3, className: "bg-[var(--ky-warning-bg)] text-[var(--ky-warning)]" },
  REJECTED: { label: "Rejected", icon: CircleAlert, className: "bg-[var(--ky-danger-bg)] text-[var(--ky-danger)]" },
  PAUSED: { label: "Paused", icon: Pause, className: "bg-[var(--ky-warning-bg)] text-[var(--ky-warning)]" },
  DISABLED: { label: "Disabled", icon: Ban, className: "bg-[var(--ky-danger-bg)] text-[var(--ky-danger)]" },
  DRAFT: { label: "Draft", icon: Circle, className: "bg-[var(--ky-bg-surface-sunken)] text-[var(--ky-text-secondary)]" },
};

export const titleCase = (value?: string | null) => {
  const v = String(value ?? "").replace(/_/g, " ").trim().toLowerCase();
  return v ? v.charAt(0).toUpperCase() + v.slice(1) : "";
};

export function TemplateStatusBadge({ status, className }: { status: string; className?: string }) {
  const b = BADGE[String(status).toUpperCase()] ?? { ...BADGE.DRAFT, label: titleCase(status) || "Unknown" };
  const Icon = b.icon;
  return (
    <span className={cn("inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-medium", b.className, className)}>
      <Icon className="size-3" strokeWidth={2.5} aria-hidden />
      {b.label}
    </span>
  );
}

const SCRIPT_REGION = /^([a-z]{2,3})(?:[_-]([A-Za-z]{2}))?$/;

/** "en_IN" → "English (IN)", "hi" → "Hindi", "en_US" → "English (US)". Unknown codes come back as they are. */
export function languageLabel(code?: string | null) {
  const value = String(code ?? "").trim();
  const m = SCRIPT_REGION.exec(value);
  if (!m) return value;
  try {
    const name = new Intl.DisplayNames(["en"], { type: "language" }).of(m[1]);
    if (!name || name === m[1]) return value;
    return m[2] ? `${name} (${m[2].toUpperCase()})` : name;
  } catch {
    return value;
  }
}

/** Template "type" in words, from its header: Text, Image, Video, Document, Location, Carousel. */
export function templateTypeLabel(components: unknown) {
  if (!Array.isArray(components) || components.length === 0) return "Text";
  if (components.some((c) => c?.type === "CAROUSEL")) return "Carousel";
  const header = components.find((c) => c?.type === "HEADER");
  const format = String(header?.format ?? "").toUpperCase();
  return format && format !== "TEXT" ? titleCase(format) : "Text";
}
