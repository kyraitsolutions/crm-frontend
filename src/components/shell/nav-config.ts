import {
  Bot,
  Gauge,
  Instagram,
  Radio,
  Sparkles,
  Inbox,
  Mail,
  MessageCircle,
  Settings,
  UserRound,
  Users,
  Workflow,
  FileText,
  Facebook,
  Bell,
  LayoutDashboard,
  Link2,
  Megaphone,
  MessageSquareText,
  UserCheck,
  Send,
  Ban,
  PenLine,
  ShieldCheck,
  UsersRound,
  Newspaper,
  ClipboardList,
  UserPlus,
  ChartColumn,
  BriefcaseBusiness,
  type LucideIcon,
} from "lucide-react";

import { ROUTES } from "@/constants/routes/base.route";
import { ACCOUNT_PATHS } from "@/constants/routes/account.path";
import { FACEBOOK_PATHS } from "@/constants/routes/facebook.path";
import { hasPermission, PERMISSIONS } from "@/rbac";

// The app's navigation, in Figma "N2 Shell" order (Home, CRM, Marketing, Automation,
// Channels). Set-up only pages (integrations, webhooks, API docs, data) live in Settings,
// as they did in the old settings page.
// Only pages that exist are listed, each behind the permission its route checks.
// Figma items without a page yet (Deals, Tasks, Pipelines, Calls, Insights, Reports)
// are left out until those modules ship.

/** `match`: the area the link stands for when it is wider than `to` (any page under it). */
export type TNavLink = { id: string; label: string; to: string; match?: string; badge?: number; icon?: LucideIcon };
export type TNavItem = Omit<TNavLink, "icon"> & { icon: LucideIcon; children?: TNavLink[] };
export type TNavSection = { id: string; label: string; items: TNavItem[] };

const SETTINGS = `${ROUTES.DASHBOARD}/settings`;

type TRule = string | string[] | null; // null: everyone signed in

type TItemSpec = Omit<TNavItem, "children"> & { permission: TRule; children?: (TNavLink & { permission?: TRule })[] };

const allowed = (permissions: string[], rule: TRule | undefined) => !rule || hasPermission(permissions, rule);

/** careers: Kyra has switched careers on for this workspace (see useCareersEnabled). */
export type TNavOptions = { careers?: boolean };

export const buildNav = (accountId: string | null | undefined, permissions: string[], options: TNavOptions = {}): TNavSection[] => {
  const account = accountId ? ACCOUNT_PATHS.byId(String(accountId)) : ROUTES.DASHBOARD;
  const inAccount = (path: string) => `${account}${path}`;

  const sections: { id: string; label: string; items: TItemSpec[] }[] = [
    {
      id: "home",
      label: "Home",
      items: [
        { id: "dashboard", label: "Dashboard", to: account, icon: Gauge, permission: null },
        { id: "inbox", label: "Inbox", to: inAccount("/live-chat"), icon: Inbox, permission: PERMISSIONS.LIVE_CHAT.VIEW },
      ],
    },
    {
      id: "crm",
      label: "CRM",
      items: [
        { id: "leads", label: "Leads Centre", to: inAccount("/leads"), icon: Users, permission: PERMISSIONS.LEADS.VIEW },
        { id: "contacts", label: "Contacts", to: inAccount("/contacts"), icon: UserRound, permission: PERMISSIONS.CONTACTS.VIEW },
        { id: "lead-forms", label: "Lead Forms", to: inAccount("/lead-forms"), icon: FileText, permission: PERMISSIONS.LEADS_FORMS.VIEW },
      ],
    },
    {
      id: "marketing",
      label: "Marketing",
      items: [
        {
          id: "whatsapp-marketing",
          label: "WhatsApp Marketing",
          to: inAccount("/broadcast/whatsapp"),
          icon: MessageCircle,
          permission: PERMISSIONS.WHATSAPP_MARKETING.VIEW,
          children: [
            { id: "wa-overview", icon: LayoutDashboard, label: "Overview", to: inAccount("/broadcast/whatsapp") },
            { id: "wa-campaigns", icon: Megaphone, label: "Campaigns", to: inAccount("/broadcast/whatsapp/campaigns") },
            { id: "wa-templates", icon: FileText, label: "Templates", to: inAccount("/broadcast/templates") },
            { id: "wa-canned", icon: MessageSquareText, label: "Canned messages", to: `${SETTINGS}/whatsapp/canned-messages`, permission: PERMISSIONS.WHATSAPP.VIEW },
            { id: "wa-optin", icon: UserCheck, label: "Opt-in", to: `${SETTINGS}/whatsapp/optin`, permission: PERMISSIONS.WHATSAPP.VIEW },
          ],
        },
        {
          id: "email-marketing",
          label: "Email Marketing",
          to: inAccount("/email-marketing"),
          icon: Mail,
          permission: PERMISSIONS.EMAIL_MARKETING.VIEW,
          children: [
            { id: "em-overview", icon: LayoutDashboard, label: "Overview", to: inAccount("/email-marketing") },
            { id: "em-campaigns", icon: Send, label: "Campaigns", to: inAccount("/email-marketing/campaigns") },
            { id: "em-groups", icon: UsersRound, label: "Groups", to: inAccount("/email-marketing/groups") },
            { id: "em-templates", icon: FileText, label: "Templates", to: inAccount("/email-marketing/templates") },
            { id: "em-automations", icon: Workflow, label: "Automations", to: inAccount("/email-marketing/automations") },
            { id: "em-deliverability", icon: ShieldCheck, label: "Deliverability", to: inAccount("/email-marketing/deliverability") },
            { id: "em-suppression", icon: Ban, label: "Suppression", to: inAccount("/email-marketing/suppression") },
            { id: "em-signatures", icon: PenLine, label: "Signatures", to: inAccount("/email-marketing/signatures") },
          ],
        },
        {
          id: "meta",
          label: "Meta",
          to: FACEBOOK_PATHS.OVERVIEW,
          icon: Facebook,
          permission: PERMISSIONS.FACEBOOK.VIEW,
          children: [
            { id: "meta-overview", icon: LayoutDashboard, label: "Overview", to: FACEBOOK_PATHS.OVERVIEW },
            { id: "meta-posts", icon: Newspaper, label: "Posts", to: FACEBOOK_PATHS.POSTS },
            { id: "meta-forms", icon: ClipboardList, label: "Lead forms", to: FACEBOOK_PATHS.LEAD_FORMS },
            { id: "meta-leads", icon: UserPlus, label: "Leads", to: FACEBOOK_PATHS.LEADS },
            { id: "meta-insights", icon: ChartColumn, label: "Insights", to: FACEBOOK_PATHS.INSIGHTS },
            // Also the connect page (…/settings/facebook) and anything else under Settings › Facebook.
            { id: "meta-connection", icon: Link2, label: "Page & connection", to: FACEBOOK_PATHS.SETTING, match: FACEBOOK_PATHS.ROOT },
          ],
        },
      ],
    },
    {
      id: "automation",
      label: "Automation",
      items: [
        { id: "chatbots", label: "Chatbots", to: inAccount("/chatbot"), icon: Bot, permission: PERMISSIONS.CHATBOTS.VIEW },
        { id: "chatflows", label: "Chatflows", to: `${SETTINGS}/chatflows`, icon: Workflow, permission: PERMISSIONS.CHATBOTS.VIEW },
        { id: "ai-agent", label: "AI Agent", to: `${SETTINGS}/ai-agent`, icon: Sparkles, permission: PERMISSIONS.WHATSAPP.VIEW },
      ],
    },
    {
      id: "channels",
      label: "Channels",
      items: [
        {
          id: "channels",
          label: "Channels",
          to: `${SETTINGS}/whatsapp/overview`,
          icon: Radio,
          permission: [PERMISSIONS.WHATSAPP.VIEW, PERMISSIONS.INSTAGRAM.VIEW, PERMISSIONS.TELEGRAM.VIEW],
          children: [
            // Every /settings/whatsapp/* page (templates, profile, …) belongs here unless a
            // more specific link (Canned messages, Opt-in) claims it.
            { id: "ch-whatsapp", icon: MessageCircle, label: "WhatsApp", to: `${SETTINGS}/whatsapp/overview`, match: `${SETTINGS}/whatsapp`, permission: PERMISSIONS.WHATSAPP.VIEW },
            { id: "ch-instagram", icon: Instagram, label: "Instagram", to: `${SETTINGS}/instagram`, permission: PERMISSIONS.INSTAGRAM.VIEW },
            { id: "ch-telegram", icon: Send, label: "Telegram", to: `${SETTINGS}/telegram`, permission: PERMISSIONS.TELEGRAM.VIEW },
          ],
        },
      ],
    },
    {
      id: "company",
      label: "Company",
      items: options.careers
        ? [
            {
              id: "careers",
              label: "Careers",
              to: inAccount("/careers"),
              icon: BriefcaseBusiness,
              permission: PERMISSIONS.CAREERS.VIEW,
              children: [
                // Jobs covers every …/careers page (new / edit job) except Applications and Settings, the longer matches.
                { id: "careers-jobs", icon: BriefcaseBusiness, label: "Jobs", to: inAccount("/careers"), match: inAccount("/careers") },
                { id: "careers-applications", icon: UserCheck, label: "Applications", to: inAccount("/careers/applications") },
                { id: "careers-settings", icon: Settings, label: "Settings", to: inAccount("/careers/settings") },
              ],
            },
          ]
        : [],
    },
  ];

  return sections
    .map((section) => ({
      id: section.id,
      label: section.label,
      items: section.items
        .filter((item) => allowed(permissions, item.permission))
        .map(({ permission: _permission, children, ...item }) => {
          const kids = children?.filter((child) => allowed(permissions, child.permission)).map(({ permission: _p, ...child }) => child);
          return kids?.length ? { ...item, children: kids, to: kids[0].to } : { ...item, children: undefined };
        }),
    }))
    .filter((section) => section.items.length > 0);
};

/** Footer links (Figma: Notifications, Settings; Help has no page yet). */
export const FOOTER_NAV: TNavItem[] = [
  { id: "notifications", label: "Notifications", to: "/dashboard/notifications", icon: Bell },
  { id: "settings", label: "Settings", to: SETTINGS, icon: Settings },
];

const norm = (path: string) => path.replace(/\/+$/, "") || "/";

/**
 * Best match for the current URL: the longest link that is the path or a parent of it.
 * Overview links (the group's own root) only match exactly, so "Campaigns" wins on /campaigns.
 */
export const findActive = (sections: TNavSection[], pathname: string) => {
  const path = norm(pathname);
  let best: { item: TNavItem; child?: TNavLink; length: number } | undefined;
  const consider = (to: string, item: TNavItem, child?: TNavLink, exact = false) => {
    const target = norm(to);
    const hit = path === target || (!exact && path.startsWith(`${target}/`));
    // On a tie (a group and its Overview share a URL) the sub-page wins, so it is highlighted.
    const better = !best || target.length > best.length || (target.length === best.length && !!child && !best.child);
    if (hit && better) best = { item, child, length: target.length };
  };
  for (const item of [...sections.flatMap((s) => s.items), ...FOOTER_NAV]) {
    // A group's own link is its first sub-page's, so only the sub-pages are matched.
    // Dashboard is every account page's parent: exact only.
    if (!item.children) consider(item.to, item, undefined, item.id === "dashboard");
    for (const child of item.children ?? []) consider(child.match ?? child.to, item, child, !child.match && child.label === "Overview");
  }
  return best && { item: best.item, child: best.child };
};
