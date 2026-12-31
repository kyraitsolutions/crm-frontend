import { Bot, Instagram, Mail, MessageCircle, Send, type LucideIcon } from "lucide-react";

import type { TReplyWindow } from "../services/inbox.service";
import type { TConversation } from "../types/conversation.type";
import { buildAndGetVisitorDisplayNameByVisitorId } from "../utils/getVisitorDisplayName";

/** Inbox display helpers (Figma "N6"). Pure, so they are unit tested. */

export type TChannelMeta = { label: string; icon: LucideIcon; dot: string };

const CHANNELS: Record<string, TChannelMeta> = {
  whatsapp: { label: "WhatsApp", icon: MessageCircle, dot: "bg-[#16a34a]" },
  chatbot: { label: "Web", icon: Bot, dot: "bg-[#2563eb]" },
  instagram: { label: "Instagram", icon: Instagram, dot: "bg-[#db2777]" },
  messenger: { label: "Messenger", icon: MessageCircle, dot: "bg-[#0ea5e9]" },
  telegram: { label: "Telegram", icon: Send, dot: "bg-[#0284c7]" },
  email: { label: "Email", icon: Mail, dot: "bg-[#7c3aed]" },
};

export const channelMeta = (platform?: string | null): TChannelMeta => CHANNELS[String(platform || "")] ?? { label: String(platform || "Chat"), icon: MessageCircle, dot: "bg-[var(--ky-text-tertiary,#9ca3af)]" };

/** Channel tabs, in the design's order; only channels with chats (plus All) are shown. */
export const CHANNEL_ORDER = ["whatsapp", "chatbot", "instagram", "messenger", "telegram", "email"] as const;

export const contactName = (c?: Partial<TConversation> | null) =>
  c?.contact?.name?.trim() || c?.contact?.phoneNumber?.trim() || c?.contact?.email?.trim() || buildAndGetVisitorDisplayNameByVisitorId(String(c?.visitorId || "")) || "Visitor";

/** True once we know the person's name (from the channel, a teammate or the chatbot's lead form). */
export const hasPersonName = (c?: Partial<TConversation> | null) => !!c?.contact?.name?.trim();

/** Avatar colour for someone we don't have a name for yet (shown with a person icon). */
export const UNNAMED_TONE = "bg-[var(--ky-bg-surface-sunken)] text-[var(--ky-text-secondary)]";

export const initials = (name: string) => {
  const words = name
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (!words.length) return "?";
  if (/^\d/.test(words[0])) return "#";
  return ((words[0][0] || "") + (words.length > 1 ? words[words.length - 1][0] : words[0][1] || "")).toUpperCase();
};

// Soft avatar tints (bg / text) that read in light and dark; picked by name so a person keeps theirs.
const TONES = [
  "bg-[color-mix(in_oklab,#16a34a_16%,var(--ky-bg-surface))] text-[color-mix(in_oklab,#15803d_85%,var(--ky-text))]",
  "bg-[color-mix(in_oklab,#2563eb_16%,var(--ky-bg-surface))] text-[color-mix(in_oklab,#1d4ed8_85%,var(--ky-text))]",
  "bg-[color-mix(in_oklab,#db2777_16%,var(--ky-bg-surface))] text-[color-mix(in_oklab,#be185d_85%,var(--ky-text))]",
  "bg-[color-mix(in_oklab,#d97706_18%,var(--ky-bg-surface))] text-[color-mix(in_oklab,#b45309_85%,var(--ky-text))]",
  "bg-[color-mix(in_oklab,#7c3aed_16%,var(--ky-bg-surface))] text-[color-mix(in_oklab,#6d28d9_85%,var(--ky-text))]",
  "bg-[color-mix(in_oklab,#0891b2_16%,var(--ky-bg-surface))] text-[color-mix(in_oklab,#0e7490_85%,var(--ky-text))]",
];
export const avatarTone = (name: string) => {
  let hash = 0;
  for (const ch of name) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return TONES[hash % TONES.length];
};

/** "now", "2m", "3h", "Mon", "12 Apr", "12 Apr 2025". */
export function shortTime(value?: string | Date | null, now = new Date()) {
  if (!value) return "";
  const at = new Date(value);
  const ms = now.getTime() - at.getTime();
  if (Number.isNaN(ms)) return "";
  if (ms < 60_000) return "now";
  if (ms < 3600_000) return `${Math.floor(ms / 60_000)}m`;
  if (ms < 24 * 3600_000 && at.getDate() === now.getDate()) return `${Math.floor(ms / 3600_000)}h`;
  if (ms < 6 * 24 * 3600_000) return at.toLocaleDateString(undefined, { weekday: "short" });
  return at.toLocaleDateString(undefined, { day: "numeric", month: "short", ...(at.getFullYear() !== now.getFullYear() && { year: "numeric" }) });
}

/** "21h left", "45m left", "Reply window expired"; null when the channel has no window. */
export function windowLabel(window?: TReplyWindow | null) {
  if (!window || window.state === "none") return null;
  if (window.state === "expired" || !window.msLeft) return "Reply window expired";
  const minutes = Math.max(1, Math.floor(window.msLeft / 60_000));
  return minutes >= 60 ? `${Math.floor(minutes / 60)}h left` : `${minutes}m left`;
}

/** The reply window now, from the conversation (recomputed client-side so it ticks down). */
export function liveWindow(c?: Partial<TConversation> | null, now = new Date()): TReplyWindow {
  if (c?.platform !== "whatsapp" && c?.platform !== "instagram") return { state: "none", msLeft: null };
  const expires = c.customerWindowExpiresAt ? new Date(c.customerWindowExpiresAt as unknown as string).getTime() : NaN;
  const msLeft = expires - now.getTime();
  if (Number.isNaN(msLeft) || msLeft <= 0) return { state: "expired", msLeft: 0 };
  return { state: msLeft <= 3 * 3600_000 ? "expiring" : "open", msLeft };
}

/** Row badge colour: red under an hour, amber under three. */
export const windowUrgency = (w: TReplyWindow) => (w.state !== "expiring" || w.msLeft == null ? null : w.msLeft <= 3600_000 ? "critical" : "warning");

/** "20h 14m left" for the profile countdown; "Closed" once expired. */
export function windowCountdown(w: TReplyWindow) {
  if (w.state === "none") return null;
  if (w.state === "expired" || !w.msLeft) return "Closed";
  const mins = Math.max(1, Math.floor(w.msLeft / 60_000));
  const h = Math.floor(mins / 60);
  return h ? `${h}h ${mins % 60}m left` : `${mins}m left`;
}

const TYPE_PREVIEW: Record<string, string> = {
  image: "Photo",
  video: "Video",
  audio: "Voice message",
  document: "Document",
  sticker: "Sticker",
  location: "Location",
  contact: "Contact card",
  template: "Template",
  interactive: "Buttons",
  reaction: "Reaction",
  unsupported: "Message",
};

/** The list row's last line: the text, or what kind of message it was. */
export function previewOf(c?: Partial<TConversation> | null) {
  const last = c?.lastMessage;
  const text = last?.text?.trim();
  if (text) return text;
  return TYPE_PREVIEW[String(last?.type || "")] ?? "No messages yet";
}

/** Who sent the last message: "me" / "bot" show ticks in the list. */
export const lastFromTeam = (c?: Partial<TConversation> | null) => c?.lastMessage?.from === "me" || c?.lastMessage?.from === "bot";

export function assigneeOf(c?: Partial<TConversation> | null) {
  const live = (c?.metadata as { liveChat?: { assigneeId?: string; assigneeName?: string } } | undefined)?.liveChat;
  const id = String(live?.assigneeId || "").trim();
  return id ? { id, name: String(live?.assigneeName || "").trim() || "Teammate" } : null;
}

export const statusLabel = (status?: string | null) => {
  const s = String(status || "open").toLowerCase();
  // Old rows stored message delivery states here.
  if (["sent", "delivered", "read", "received", "failed"].includes(s)) return "Open";
  return s.charAt(0).toUpperCase() + s.slice(1).replace(/[-_]/g, " ");
};

/** "TODAY · APR 28", "YESTERDAY · APR 27", "MON · APR 21", "APR 2, 2025". */
export function dayLabel(value: string | Date, now = new Date()) {
  const at = new Date(value);
  const day = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diff = Math.round((day(now) - day(at)) / 86_400_000);
  const md = at.toLocaleDateString("en-US", { month: "short", day: "numeric" }).toUpperCase();
  if (diff === 0) return `TODAY · ${md}`;
  if (diff === 1) return `YESTERDAY · ${md}`;
  if (diff > 1 && diff < 7) return `${at.toLocaleDateString("en-US", { weekday: "short" }).toUpperCase()} · ${md}`;
  return at.getFullYear() === now.getFullYear() ? md : at.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }).toUpperCase();
}
