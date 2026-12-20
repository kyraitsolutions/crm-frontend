import { FileText, LayoutGrid, MessageCircleMore, MessageSquare, MessageSquareText, MessagesSquare, Phone, Radio, ShieldCheck, Wallet, type LucideIcon } from "lucide-react";

import { ROUTES } from "@/constants/routes";
import { hasPermission, PERMISSIONS } from "@/rbac";

// Settings › WhatsApp menu, docked beside the main sidebar like Settings (KyraSubnavPanel):
// foldable groups, an icon rail when folded, tabs on phones.

export type TWhatsAppLink = {
  id: string;
  label: string;
  icon: LucideIcon;
  to: string;
  /** Also active for pages under this path (e.g. …/template-messages/create). */
  prefix?: string;
  /** Other exact paths that show this entry as active (e.g. the connect page). */
  aliases?: string[];
  permission?: string | string[];
};
export type TWhatsAppGroup = { id: string; label: string; icon: LucideIcon; links: TWhatsAppLink[] };

export const WHATSAPP_SETTINGS_BASE = `${ROUTES.DASHBOARD}/settings/whatsapp`;
const BASE = WHATSAPP_SETTINGS_BASE;

export const WHATSAPP_SETTINGS_GROUPS: TWhatsAppGroup[] = [
  {
    id: "channel",
    label: "Channel",
    icon: Radio,
    links: [
      { id: "overview", label: "Overview", icon: LayoutGrid, to: `${BASE}/overview` },
      // The connect page (…/settings/whatsapp, shown until a number is connected) is this entry's "Not connected" state.
      { id: "number", label: "Number & connection", icon: Phone, to: `${BASE}/setting`, aliases: [BASE] },
      { id: "credits", label: "Credits & spend", icon: Wallet, to: `${BASE}/credits` },
    ],
  },
  {
    id: "messaging",
    label: "Messaging",
    icon: MessagesSquare,
    links: [
      { id: "templates", label: "Templates", icon: FileText, to: `${BASE}/template-messages`, prefix: `${BASE}/template-messages` },
      { id: "canned", label: "Saved replies", icon: MessageSquareText, to: `${BASE}/canned-messages`, prefix: `${BASE}/canned-messages` },
      { id: "optin", label: "Opt-in & opt-out", icon: ShieldCheck, to: `${BASE}/optin` },
    ],
  },
  {
    id: "inbox",
    label: "Inbox",
    icon: MessageCircleMore,
    links: [{ id: "live-chat", label: "Live chat rules", icon: MessageSquare, to: `${BASE}/chat-setting`, permission: [PERMISSIONS.WHATSAPP.VIEW, PERMISSIONS.LIVE_CHAT.VIEW] }],
  },
];

export const whatsappGroupsFor = (permissions: string[]) =>
  WHATSAPP_SETTINGS_GROUPS.map((group) => ({
    ...group,
    links: group.links.filter((link) => !link.permission || hasPermission(permissions, link.permission)),
  })).filter((group) => group.links.length > 0);

/** The menu entry for a path: exact match first, then the longest prefix. */
export function activeWhatsAppLink(pathname: string) {
  const path = pathname.replace(/\/+$/, "");
  const links = WHATSAPP_SETTINGS_GROUPS.flatMap((group) => group.links);
  return (
    links.find((link) => link.to === path || link.aliases?.includes(path)) ??
    links.filter((link) => link.prefix && path.startsWith(`${link.prefix}/`)).sort((a, b) => b.prefix!.length - a.prefix!.length)[0] ??
    null
  );
}
