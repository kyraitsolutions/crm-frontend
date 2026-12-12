import type { ConfigurationItem } from "@/pages/Settings/configuration/store/configuration.store";
import type { ITeam } from "@/types/teams.type";
import type { ILead } from "../../types/lead.type";

/** Shared class strings so every card on the page looks the same in light and dark. */
export const CARD =
  "rounded-2xl border border-[var(--ky-border)] bg-[var(--ky-bg-surface)]";
export const CARD_TITLE = "text-sm font-semibold text-[var(--ky-text)]";
export const MUTED = "text-[var(--ky-text-secondary)]";
export const ICON_BUTTON =
  "grid size-8 shrink-0 place-items-center rounded-lg text-[var(--ky-text-secondary)] outline-none transition-colors hover:bg-[var(--ky-bg-surface-sunken)] hover:text-[var(--ky-text)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)] disabled:pointer-events-none disabled:opacity-50";

export type NoteSource = NonNullable<ILead["notes"]>[number]["activitySource"];

export const NOTE_SOURCES: { value: NoteSource; label: string }[] = [
  { value: "note", label: "Note" },
  { value: "phone_call", label: "Call" },
  { value: "whatsapp", label: "WhatsApp" },
  { value: "email", label: "Email" },
  { value: "message", label: "Message" },
];

export const noteSourceLabel = (source: string) =>
  NOTE_SOURCES.find((item) => item.value === source)?.label ?? "Note";

export function initialsOf(name?: string) {
  const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  return ((parts[0][0] || "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}

/** Digits only, for tel: and wa.me links. Keeps a leading + for tel:. */
export function phoneDigits(phone?: string) {
  return String(phone || "").replace(/[^\d]/g, "");
}

export function telLink(phone?: string) {
  const digits = phoneDigits(phone);
  if (!digits) return null;
  return `tel:${String(phone).trim().startsWith("+") ? "+" : ""}${digits}`;
}

export function whatsappLink(phone?: string) {
  const digits = phoneDigits(phone);
  // wa.me needs the country code; a 10-digit number alone can't be routed reliably.
  return digits.length >= 8 ? `https://wa.me/${digits}` : null;
}

/** The number to message on WhatsApp: the "WhatsApp number" (mobile) if set, else the phone. */
export function whatsappNumberOf(lead: Pick<ILead, "phone" | "mobile">) {
  return phoneDigits(lead.mobile).length >= 8 ? lead.mobile : lead.phone;
}

/** Stages in their configured order; the lead's stage is matched on key, then label. */
export function orderedStages(stages: ConfigurationItem[]) {
  return [...stages].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
}

export function stageIndexOf(stages: ConfigurationItem[], stage?: string) {
  const value = String(stage || "").toLowerCase();
  if (!value) return -1;
  return stages.findIndex(
    (item) => item.key.toLowerCase() === value || item.label.toLowerCase() === value,
  );
}

export function stageLabel(stages: ConfigurationItem[], stage?: string) {
  const index = stageIndexOf(stages, stage);
  if (index >= 0) return stages[index].label;
  return stage ? stage.charAt(0).toUpperCase() + stage.slice(1) : "No stage";
}

/** "Lost" style stages are shown in red instead of the brand colour. */
export const isLostStage = (item?: ConfigurationItem) =>
  /lost|disqualified|junk|closed[-_ ]?lost/i.test(`${item?.key ?? ""} ${item?.label ?? ""}`);

export function userName(user?: ITeam) {
  if (!user) return "";
  const { firstName = "", lastName = "" } = user.userProfile ?? {};
  return `${firstName} ${lastName}`.trim() || user.email || "";
}

export function ownerOf(lead: ILead, users: ITeam[]) {
  const assigned = lead.assignedTo as unknown;
  const id =
    typeof assigned === "string"
      ? assigned
      : (assigned as { userId?: string } | null)?.userId ?? "";
  const user = users.find((item) => item.userId === id);
  const fallback =
    typeof assigned === "object" && assigned
      ? (assigned as { firstName?: string }).firstName ?? ""
      : "";
  return { id, name: userName(user) || fallback };
}

/** Plain text from a stored HTML email body (no markup is rendered). */
export function htmlToText(html?: string) {
  if (!html) return "";
  const doc = new DOMParser().parseFromString(html, "text/html");
  return (doc.body.textContent || "").replace(/\s+/g, " ").trim();
}

export function locationOf(lead: ILead) {
  const location = lead.meta?.location;
  return [location?.city, location?.country].filter(Boolean).join(", ") || location?.address || "";
}
