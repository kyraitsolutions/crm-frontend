import { forwardRef } from "react";
import { ClipboardList, Link2, Megaphone, UserRound, type LucideIcon, type LucideProps } from "lucide-react";
import { FaGoogle } from "react-icons/fa";

import type { SubnavGroup, SubnavLink } from "@/components/shell/kyra-subnav";
import { GOOGLE_PATHS } from "@/constants/routes/google.path";
import { PERMISSIONS } from "@/rbac";

/**
 * The Google logo (react-icons) shaped like a lucide icon, because the sidebar and the docked menu
 * take lucide icons. Lucide-only props (strokeWidth, absoluteStrokeWidth) are dropped.
 */
export const GoogleIcon = forwardRef<SVGSVGElement, LucideProps>(function GoogleIcon({ className, size, color, style, "aria-hidden": ariaHidden }, _ref) {
  return <FaGoogle className={className} size={size} color={color} style={style} aria-hidden={ariaHidden ?? true} />;
}) as unknown as LucideIcon;

// Channels › Google menu, docked beside the main sidebar like Facebook's (KyraSubnavPanel).
// Later phases add groups here: Ads reports, Business Profile, Analytics, Search Console.

export const GOOGLE_GROUPS: SubnavGroup[] = [
  {
    id: "account",
    label: "Account",
    icon: UserRound,
    links: [{ id: "connection", label: "Connection", icon: Link2, to: GOOGLE_PATHS.CONNECTION }],
  },
  {
    id: "ads",
    label: "Google Ads",
    icon: Megaphone,
    links: [{ id: "lead-forms", label: "Lead forms", icon: ClipboardList, to: GOOGLE_PATHS.LEAD_FORMS }],
  },
];

export function activeGoogleLink(pathname: string): SubnavLink | null {
  const path = pathname.replace(/\/+$/, "");
  return GOOGLE_GROUPS.flatMap((group) => group.links).find((link) => link.to === path) ?? null;
}

/** Connecting, disconnecting and the lead form key need this (the API's rule). */
export const GOOGLE_MANAGE = PERMISSIONS.GOOGLE.UPDATE;
