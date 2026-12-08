import {
  Bell,
  Building2,
  CircleUserRound,
  Crown,
  FolderKanban,
  HardDrive,
  History,
  Palette,
  ReceiptText,
  Server,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  UserRound,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";

import { ROUTES } from "@/constants/routes";
import { hasPermission, PERMISSIONS } from "@/rbac";

// Settings left navigation (Figma "Settings · Desktop", 12:7522): Account, Workspace,
// Billing, System. Tool pages that also live under /settings (WhatsApp, chatflows,
// integrations, …) are reached from the main sidebar and keep their own full-width layout.

export type TSettingsLink = { id: string; label: string; to: string; icon: LucideIcon; permission?: string | string[] };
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
      { id: "workspaces", icon: FolderKanban, label: "Workspaces", to: `${BASE}/workspace`, permission: PERMISSIONS.ACCOUNTS.VIEW },
      { id: "users", icon: Users, label: "Users", to: `${BASE}/users`, permission: PERMISSIONS.TEAMS.VIEW },
      { id: "roles", icon: ShieldCheck, label: "Roles & permissions", to: `${BASE}/roles`, permission: PERMISSIONS.ROLE.VIEW },
      { id: "configuration", icon: SlidersHorizontal, label: "Configuration", to: `${BASE}/configuration`, permission: PERMISSIONS.CONFIGURATION.VIEW },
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
  {
    id: "system",
    icon: Server,
    label: "System",
    links: [
      { id: "activity", icon: History, label: "Activity logs", to: `${BASE}/activity-logs`, permission: PERMISSIONS.ACTIVITY_LOGS.VIEW },
      { id: "storage", icon: HardDrive, label: "Storage", to: `${BASE}/storage`, permission: PERMISSIONS.STORAGE.VIEW },
      { id: "recycle", icon: Trash2, label: "Recycle bin", to: `${BASE}/recyclebin`, permission: PERMISSIONS.RECYCLE_BIN.VIEW },
    ],
  },
];

export const settingsGroupsFor = (permissions: string[]) =>
  SETTINGS_GROUPS.map((group) => ({
    ...group,
    links: group.links.filter((link) => !link.permission || hasPermission(permissions, link.permission)),
  })).filter((group) => group.links.length > 0);

const norm = (path: string) => path.replace(/\/+$/, "");

/** The settings link for this URL (its own page or a page under it), if it is one. */
export const activeSettingsLink = (pathname: string) => {
  const path = norm(pathname);
  for (const group of SETTINGS_GROUPS) {
    for (const link of group.links) {
      if (path === link.to || path.startsWith(`${link.to}/`)) return link;
    }
  }
  return undefined;
};
