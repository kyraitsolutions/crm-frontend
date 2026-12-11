import {
  Bell,
  BookOpenText,
  Cable,
  Code2,
  Database,
  Plug,
  Webhook,
  Building2,
  CircleUserRound,
  Crown,
  FolderKanban,
  HardDrive,
  History,
  ListChecks,
  MessagesSquare,
  Palette,
  ReceiptText,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  UserRound,
  Users,
  Wallet,
  Workflow,
  type LucideIcon,
} from "lucide-react";

import { ROUTES } from "@/constants/routes";
import { hasPermission, PERMISSIONS } from "@/rbac";

// Settings left navigation (Figma "Settings · Desktop", 12:7522). The main sidebar keeps
// day-to-day work (Dashboard, Inbox, CRM, Marketing); set-up lives here, as in the old
// settings page: Account, Workspace, Channels, Bots & automation, Integrations,
// Developer space, Data, Billing.
// WhatsApp channel pages keep their own layout (they have their own menu), and the
// chatflow builder stays full screen (`excludes`).

export type TSettingsLink = {
  id: string;
  label: string;
  to: string;
  icon: LucideIcon;
  permission?: string | string[];
  /** Checked against the user's organisation permissions too (shown before a workspace is open). */
  orgLevel?: boolean;
  /** Opens in a new tab (live API docs). */
  external?: boolean;
  /** Paths under `to` that are not this settings page (full-screen tools). */
  excludes?: string[];
  /** Matches this prefix instead of `to` (a section with several pages). */
  match?: string;
};

/** Live API reference (Swagger, served by the backend at /api/docs). VITE_API_DOCS_URL overrides it. */
export const apiDocsUrl = (env: { VITE_API_DOCS_URL?: string; VITE_API_URL?: string } = import.meta.env as { VITE_API_DOCS_URL?: string; VITE_API_URL?: string }) =>
  env.VITE_API_DOCS_URL || `${(env.VITE_API_URL || "https://api.kyraitsolutions.com").replace(/\/+$/, "")}/api/docs`;
export const API_DOCS_URL = apiDocsUrl();
export type TSettingsGroup = { id: string; label: string; icon: LucideIcon; links: TSettingsLink[] };

const BASE = `${ROUTES.DASHBOARD}/settings`;

export const SETTINGS_GROUPS: TSettingsGroup[] = [
  {
    id: "account",
    icon: CircleUserRound,
    label: "Account",
    links: [
      { id: "profile", icon: UserRound, label: "Profile", to: `${BASE}/profile` },
      { id: "appearance", icon: Palette, label: "Appearance", to: `${BASE}/appearance` },
      { id: "notifications", icon: Bell, label: "Notifications", to: `${BASE}/notifications` },
    ],
  },
  {
    id: "workspace",
    icon: Building2,
    label: "Workspace",
    links: [
      { id: "company", icon: Building2, label: "Company details", to: `${BASE}/company-details`, permission: PERMISSIONS.ORGANIZATION.VIEW },
      { id: "workspaces", icon: FolderKanban, label: "Workspaces", to: `${BASE}/workspace`, permission: PERMISSIONS.ACCOUNTS.VIEW, orgLevel: true },
      { id: "users", icon: Users, label: "Users", to: `${BASE}/users`, permission: PERMISSIONS.TEAMS.VIEW },
      { id: "roles", icon: ShieldCheck, label: "Roles & permissions", to: `${BASE}/roles`, permission: PERMISSIONS.ROLE.VIEW },
    ],
  },
  {
    // Was one page with tabs; now each part is its own page in the menu.
    id: "configuration",
    icon: SlidersHorizontal,
    label: "Configuration",
    links: [
      { id: "lead-statuses", icon: ListChecks, label: "Lead statuses", to: `${BASE}/configuration/lead-statuses`, permission: PERMISSIONS.CONFIGURATION.VIEW },
      { id: "conversation-statuses", icon: MessagesSquare, label: "Conversation statuses", to: `${BASE}/configuration/conversation-statuses`, permission: PERMISSIONS.CONFIGURATION.VIEW },
      { id: "automations", icon: Workflow, label: "Automations", to: `${BASE}/configuration/automations`, permission: PERMISSIONS.CONFIGURATION.VIEW },
    ],
  },
  {
    id: "integrations",
    icon: Plug,
    label: "Integrations",
    links: [{ id: "apps", icon: Cable, label: "Apps & marketplace", to: `${BASE}/integrations`, permission: PERMISSIONS.INTEGRATIONS.VIEW }],
  },
  {
    id: "developer",
    icon: Code2,
    label: "Developer space",
    links: [
      { id: "api-docs", icon: BookOpenText, label: "API reference", to: API_DOCS_URL, external: true, permission: PERMISSIONS.WEBHOOKS.VIEW },
      { id: "webhooks", icon: Webhook, label: "Webhooks", to: `${BASE}/webhook`, permission: PERMISSIONS.WEBHOOKS.VIEW },
    ],
  },
  {
    id: "data",
    icon: Database,
    label: "Data",
    links: [
      { id: "activity", icon: History, label: "Activity logs", to: `${BASE}/activity-logs`, permission: PERMISSIONS.ACTIVITY_LOGS.VIEW },
      { id: "storage", icon: HardDrive, label: "Storage", to: `${BASE}/storage`, permission: PERMISSIONS.STORAGE.VIEW },
      { id: "recycle", icon: Trash2, label: "Recycle bin", to: `${BASE}/recyclebin`, permission: PERMISSIONS.RECYCLE_BIN.VIEW },
    ],
  },
  {
    id: "billing",
    icon: Wallet,
    label: "Billing",
    links: [
      { id: "my-plan", icon: Crown, label: "My plan", to: `${BASE}/my-plan` },
      { id: "plans", icon: ReceiptText, label: "Subscription plans", to: `${BASE}/subscription` },
    ],
  },
];

export const settingsGroupsFor = (permissions: string[], orgPermissions: string[] = []) =>
  SETTINGS_GROUPS.map((group) => ({
    ...group,
    links: group.links.filter(
      (link) => !link.permission || hasPermission(link.orgLevel ? [...orgPermissions, ...permissions] : permissions, link.permission),
    ),
  })).filter((group) => group.links.length > 0);

const norm = (path: string) => path.replace(/\/+$/, "");

/** The settings link for this URL (its own page or a page under it), if it is one. */
export const activeSettingsLink = (pathname: string) => {
  const path = norm(pathname);
  for (const group of SETTINGS_GROUPS) {
    for (const link of group.links) {
      if (link.external) continue;
      const base = link.match ?? link.to;
      if (!(path === base || path.startsWith(`${base}/`))) continue;
      if (link.excludes?.some((part) => path.slice(base.length).split("/").includes(part))) continue;
      return link;
    }
  }
  return undefined;
};
