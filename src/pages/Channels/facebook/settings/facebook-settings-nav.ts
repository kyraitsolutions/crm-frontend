import { ChartColumn, ClipboardList, LayoutGrid, Link2, Megaphone, Newspaper, UserPlus, Users } from "lucide-react";

import { FACEBOOK_PATHS } from "@/constants/routes/facebook.path";
import { PERMISSIONS } from "@/rbac";
import type { SubnavGroup, SubnavLink } from "@/components/shell/kyra-subnav";

// Settings › Facebook menu, docked beside the main sidebar like Settings › WhatsApp
// (KyraSubnavPanel): foldable groups, an icon rail when folded, tabs on phones.

export type TFacebookLink = SubnavLink & {
  /** Other exact paths that show this entry as active (the connect page is "Page & connection"). */
  aliases?: string[];
};

export const FACEBOOK_SETTINGS_GROUPS: (Omit<SubnavGroup, "links"> & { links: TFacebookLink[] })[] = [
  {
    id: "page",
    label: "Page",
    icon: Megaphone,
    links: [
      { id: "overview", label: "Overview", icon: LayoutGrid, to: FACEBOOK_PATHS.OVERVIEW },
      { id: "connection", label: "Page & connection", icon: Link2, to: FACEBOOK_PATHS.SETTING, aliases: [FACEBOOK_PATHS.ROOT] },
      { id: "insights", label: "Insights", icon: ChartColumn, to: FACEBOOK_PATHS.INSIGHTS },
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

/** Before a Page is connected only the connect page opens, so the menu shows just that entry. */
export function facebookGroupsFor(connected: boolean): SubnavGroup[] {
  if (connected) return FACEBOOK_SETTINGS_GROUPS;
  return FACEBOOK_SETTINGS_GROUPS.map((group) => ({ ...group, links: group.links.filter((link) => link.id === "connection") })).filter(
    (group) => group.links.length > 0,
  );
}

export function activeFacebookLink(pathname: string) {
  const path = pathname.replace(/\/+$/, "");
  return FACEBOOK_SETTINGS_GROUPS.flatMap((group) => group.links).find((link) => link.to === path || link.aliases?.includes(path)) ?? null;
}

/** Changing the connection (connect, disconnect, active Page) needs one of these (the API's rule). */
export const FACEBOOK_MANAGE = [PERMISSIONS.FACEBOOK.UPDATE, PERMISSIONS.INSTAGRAM.UPDATE];
