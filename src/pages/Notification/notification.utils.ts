import { differenceInCalendarDays, format, formatDistanceStrict } from "date-fns";
import type { LucideIcon } from "lucide-react";
import { Bell, Mail, Megaphone, MessageCircle, ShieldAlert, UserPlus } from "lucide-react";

import type { TNotification } from "./types/notification.type";

// Helpers for the bell panel: which tab a notification belongs to, which record it
// points at, its icon and how its time reads. Kept apart from the UI so they can be tested.

export type NotificationModule = "leads" | "conversations" | "email" | "campaigns" | "system";

export const MODULE_TABS: { key: "all" | NotificationModule; label: string }[] = [
  { key: "all", label: "All" },
  { key: "leads", label: "Leads" },
  { key: "conversations", label: "Chats" },
  { key: "email", label: "Email" },
  { key: "campaigns", label: "Campaigns" },
  { key: "system", label: "System" },
];

export const notificationId = (notification: TNotification) =>
  String((notification as any)?.id || (notification as any)?._id || "");

// Event key prefix → tab (backend registry: "lead.created" is module "leads",
// "chatbot.handoff" is "conversations", "whatsapp.*" is "system").
const PREFIX_TO_MODULE: Record<string, NotificationModule> = {
  lead: "leads",
  leads: "leads",
  conversation: "conversations",
  conversations: "conversations",
  chatbot: "conversations",
  email: "email",
  campaign: "campaigns",
  campaigns: "campaigns",
  whatsapp: "system",
  system: "system",
};

/** Tab for a notification: its `module`, else the event key prefix, else the legacy `type`. */
export function inferModule(notification: Partial<TNotification>): string {
  if (notification.module) return String(notification.module);
  const eventKey = String(notification.eventKey || "");
  if (eventKey.includes(".")) {
    const prefix = eventKey.split(".")[0];
    return PREFIX_TO_MODULE[prefix] ?? prefix;
  }
  const type = String(notification.type || "");
  if (type === "new_lead") return "leads";
  if (type === "message" || type === "chatbot" || type === "communication") return "conversations";
  if (type === "system_alert") return "system";
  return "all";
}

/** The record a notification is about (used to mute it). */
export function resolveEntity(notification: any) {
  const eventKey = String(notification.eventKey || "");
  const type = String(notification.type || "");
  const entityType =
    notification.entityType ||
    (eventKey.startsWith("lead.") || type === "new_lead"
      ? "lead"
      : eventKey.startsWith("conversation.") ||
          eventKey === "chatbot.handoff" ||
          type === "message" ||
          type === "chatbot" ||
          type === "communication"
        ? "conversation"
        : null);
  const entityId =
    notification.entityId || notification.meta?.conversationId || notification.meta?.leadId || notification.typeId || null;
  return {
    entityType: entityType ? String(entityType) : null,
    entityId: entityId ? String(entityId) : null,
  };
}

type ModuleLook = { icon: LucideIcon; label: string; chip: string };

const LOOKS: Record<NotificationModule, ModuleLook> = {
  leads: { icon: UserPlus, label: "Lead", chip: "bg-sky-500/15 text-sky-500" },
  conversations: { icon: MessageCircle, label: "Chat", chip: "bg-emerald-500/15 text-emerald-500" },
  email: { icon: Mail, label: "Email", chip: "bg-violet-500/15 text-violet-500" },
  campaigns: { icon: Megaphone, label: "Campaign", chip: "bg-amber-500/15 text-amber-500" },
  system: { icon: ShieldAlert, label: "System", chip: "bg-rose-500/15 text-rose-500" },
};

const FALLBACK: ModuleLook = { icon: Bell, label: "Update", chip: "bg-[var(--ky-primary-subtle)] text-[var(--ky-primary-text)]" };

export const moduleLook = (notification: Partial<TNotification>): ModuleLook =>
  LOOKS[inferModule(notification) as NotificationModule] ?? FALLBACK;

export type DayGroup = "Today" | "Earlier";

/** Today / Earlier (Figma 51:7783 / 51:7791), in the order the list arrives (newest first). */
export function groupByDay<T extends { createdAt?: string }>(items: T[], now = new Date()) {
  const groups: { label: DayGroup; items: T[] }[] = [];
  for (const item of items) {
    const date = item.createdAt ? new Date(item.createdAt) : null;
    const days = date && !Number.isNaN(date.getTime()) ? differenceInCalendarDays(now, date) : Infinity;
    const label: DayGroup = days <= 0 ? "Today" : "Earlier";
    const group = groups.find((entry) => entry.label === label);
    if (group) group.items.push(item);
    else groups.push({ label, items: [item] });
  }
  return groups;
}

/** "just now", "5 min ago" today; "Yesterday, 4:10 PM"; "3 Dec, 4:10 PM" before that. */
export function notificationTime(createdAt?: string, now = new Date()) {
  if (!createdAt) return "";
  const date = new Date(createdAt);
  if (Number.isNaN(date.getTime())) return "";
  const days = differenceInCalendarDays(now, date);
  if (days <= 0) {
    if (now.getTime() - date.getTime() < 60_000) return "just now";
    return `${formatDistanceStrict(date, now).replace(/ minutes?/, " min").replace(/ hours?/, " h")} ago`;
  }
  if (days === 1) return `Yesterday, ${format(date, "h:mm a")}`;
  return format(date, now.getFullYear() === date.getFullYear() ? "d MMM, h:mm a" : "d MMM yyyy");
}
