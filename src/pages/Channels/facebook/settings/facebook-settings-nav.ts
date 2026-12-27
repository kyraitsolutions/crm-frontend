import { BellRing, ChartColumn, ClipboardList, Gauge, LayoutGrid, Link2, Megaphone, Newspaper, Plus, UserPlus, Users, Wallet } from "lucide-react";

import { FACEBOOK_PATHS } from "@/constants/routes/facebook.path";
import { PERMISSIONS } from "@/rbac";
import type { SubnavGroup, SubnavLink } from "@/components/shell/kyra-subnav";

// Settings › Facebook menu, docked beside the main sidebar like Settings › WhatsApp
// (KyraSubnavPanel): foldable groups, an icon rail when folded, tabs on phones.

export type TFacebookLink = SubnavLink & {
  /** Other exact paths that show this entry as active (the connect page is "Page & connection"). */
  aliases?: string[];
  /** Also active on every page under `to` (a campaign's own page under Campaigns). */
  prefix?: boolean;
};

export const FACEBOOK_SETTINGS_GROUPS: (Omit<SubnavGroup, "links"> & { links: TFacebookLink[] })[] = [
  {
    id: "page",
    label: "Page",
    icon: LayoutGrid,
    links: [
      { id: "overview", label: "Overview", icon: LayoutGrid, to: FACEBOOK_PATHS.OVERVIEW },
      { id: "connection", label: "Page & connection", icon: Link2, to: FACEBOOK_PATHS.SETTING, aliases: [FACEBOOK_PATHS.ROOT] },
      { id: "insights", label: "Insights", icon: ChartColumn, to: FACEBOOK_PATHS.INSIGHTS },
    ],
  },
  {
    // Meta ads run from Kyra (needs metaAds.view; hidden otherwise).
    id: "ads",
    label: "Ads",
    icon: Megaphone,
    links: [
      { id: "ads-overview", label: "Ads overview", icon: Gauge, to: FACEBOOK_PATHS.ADS },
      { id: "campaigns", label: "Campaigns", icon: Megaphone, to: FACEBOOK_PATHS.CAMPAIGNS, prefix: true },
      { id: "create-ad", label: "Create ad", icon: Plus, to: FACEBOOK_PATHS.CREATE_AD },
      { id: "ad-account", label: "Ad account", icon: Wallet, to: FACEBOOK_PATHS.AD_ACCOUNT },
      { id: "budget-alerts", label: "Budget alerts", icon: BellRing, to: FACEBOOK_PATHS.BUDGET_ALERTS },
    ],
  },
  {
    id: "leads",
    label: "Lead Ads",
    icon: UserPlus,
    links: [
      { id: "lead-forms", label: "Lead forms", icon: ClipboardList, to: FACEBOOK_PATHS.LEAD_FORMS },
      { id: "leads", label: "Leads", icon: Users, to: FACEBOOK_PATHS.LEADS },
    ],
  },
  {
    id: "content",
    label: "Content",
    icon: Newspaper,
    links: [{ id: "posts", label: "Posts", icon: Newspaper, to: FACEBOOK_PATHS.POSTS }],
  },
];

/**
 * Before a Page is connected only the connect page opens, so the menu shows just that entry.
 * The Ads group needs the Meta Ads view permission; "Create ad" also needs create.
 */
export function facebookGroupsFor(connected: boolean, canViewAds = false, canCreateAds = false): SubnavGroup[] {
  const groups = (canViewAds ? FACEBOOK_SETTINGS_GROUPS : FACEBOOK_SETTINGS_GROUPS.filter((group) => group.id !== "ads")).map((group) =>
    group.id === "ads" && !canCreateAds ? { ...group, links: group.links.filter((link) => link.id !== "create-ad") } : group,
  );
  if (connected) return groups;
  return groups.map((group) => ({ ...group, links: group.links.filter((link) => link.id === "connection") })).filter(
    (group) => group.links.length > 0,
  );
}

export function activeFacebookLink(pathname: string) {
  const path = pathname.replace(/\/+$/, "");
  const links = FACEBOOK_SETTINGS_GROUPS.flatMap((group) => group.links);
  return links.find((link) => link.to === path || link.aliases?.includes(path)) ?? links.find((link) => link.prefix && path.startsWith(`${link.to}/`)) ?? null;
}

/** Changing the connection (connect, disconnect, active Page) needs one of these (the API's rule). */
export const FACEBOOK_MANAGE = [PERMISSIONS.FACEBOOK.UPDATE, PERMISSIONS.INSTAGRAM.UPDATE];
