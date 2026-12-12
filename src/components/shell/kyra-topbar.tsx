import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Bell, CircleHelp, Menu } from "lucide-react";

import { cn } from "@/lib/utils";
import { ROUTES } from "@/constants/routes";
import { useAuthStore } from "@/stores";
import { useAccountsStore } from "@/stores/accounts.store";
import Notification from "@/pages/Notification/Notification";
import { useNotificationStore } from "@/pages/Notification/store/notification.store";
import { QuickAddMenu } from "@/components/quick-add-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { KyraThemeToggle } from "@/components/kyra";

import { activeSettingsLink } from "@/pages/Settings/settings-nav";

import { DayPhaseIcon } from "./day-phase-icon";
import { KyraSearch } from "./kyra-search";
import { initialsOf, useNav } from "./kyra-sidebar";

// Top bar (Figma "N2 Shell"): workspace + a time-of-day greeting (in the user's own time
// zone, with a soft glow that changes through the day), search (⌘K / Ctrl K),
// quick add, notifications, help and the avatar. Under 1024px the hamburger opens the drawer.
// The page title is not repeated here: every page has its own heading. It names the browser
// tab instead.

const SETTINGS = `${ROUTES.DASHBOARD}/settings`;
/** Help centre or mailto: link; the help button is hidden when it is not set. */
const SUPPORT_URL = (import.meta.env.VITE_SUPPORT_URL as string | undefined)?.trim();

/** "/dashboard/settings/activity-logs" → "Activity logs": for pages the menu does not list. */
export const titleFromPath = (pathname: string) => {
  const last = pathname.split("/").filter(Boolean).pop() || "";
  if (!last || /^[0-9a-f-]{8,}$/i.test(last) || /^\d+$/.test(last) || last === "dashboard") return "Dashboard";
  const words = decodeURIComponent(last).replace(/[-_]+/g, " ").trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
};

export type TDayPhase = "dawn" | "morning" | "afternoon" | "evening" | "night";

/** "Good morning" 5–11 · "Good afternoon" 12–16 · "Good evening" 17 onwards and at night. */
export const greetingFor = (hour: number): { text: string; phase: TDayPhase } => {
  if (hour >= 5 && hour < 8) return { text: "Good morning", phase: "dawn" };
  if (hour >= 8 && hour < 12) return { text: "Good morning", phase: "morning" };
  if (hour >= 12 && hour < 17) return { text: "Good afternoon", phase: "afternoon" };
  if (hour >= 17 && hour < 20) return { text: "Good evening", phase: "evening" };
  return { text: "Good evening", phase: "night" };
};

/** The hour (0–23) now in a time zone; the device's zone when none is set or it is invalid. */
export const hourIn = (zone: string | undefined, now = new Date()) => {
  if (zone) {
    try {
      const hour = new Intl.DateTimeFormat("en-GB", { timeZone: zone, hour: "numeric", hourCycle: "h23" }).format(now);
      return Number(hour) % 24;
    } catch {
      // Unknown zone: fall back to the device.
    }
  }
  return now.getHours();
};

/**
 * The hour where the user is: the time zone saved on their profile, else their device's.
 * A UK user sees UK time, an Indian user Indian time. Re-read every minute so the greeting
 * turns over while the app stays open.
 */
const useLocalHour = (zone: string | undefined) => {
  const [hour, setHour] = useState(() => hourIn(zone));
  useEffect(() => {
    setHour(hourIn(zone));
    const timer = window.setInterval(() => setHour(hourIn(zone)), 60_000);
    return () => window.clearInterval(timer);
  }, [zone]);
  return hour;
};

const ICON_BUTTON =
  "relative grid size-9 shrink-0 place-items-center rounded-lg text-gray-600 outline-none transition-colors hover:bg-gray-100 hover:text-gray-900 focus-visible:ring-2 focus-visible:ring-[var(--ky-brand-400)]";

export function KyraTopbar({ onOpenMenu }: { onOpenMenu?: () => void }) {
  const { pathname } = useLocation();
  const { active, accountId } = useNav();
  const user = useAuthStore((state) => state.user);
  const accountName = useAuthStore((state) => state.accountName);
  const accounts = useAccountsStore((state) => state.accounts) ?? [];
  const bellCount = useNotificationStore((state) => state.bellCount);

  const workspace = accounts.find((account) => String(account.id) === String(accountId))?.accountName || accountName || "Workspace";
  // Settings pages: "Settings / Profile" rather than "Settings" everywhere.
  const settingsPage = active?.item.id === "settings" ? activeSettingsLink(pathname) : undefined;
  const title = settingsPage?.label ?? (active?.child && active.child.label !== "Overview" ? active.child.label : active?.item.label || titleFromPath(pathname));
  const zone = (user?.userProfile as { timeZone?: string } | undefined)?.timeZone || undefined;
  const greeting = greetingFor(useLocalHour(zone));

  useEffect(() => {
    document.title = title === "Dashboard" ? "Kyra AI CRM" : `${title} · Kyra AI CRM`;
  }, [title]);

  const [notificationsOpen, setNotificationsOpen] = useState(false);

  const firstName = (user?.userProfile?.firstName || user?.firstName || "").trim();
  const name = [user?.userProfile?.firstName || user?.firstName, user?.userProfile?.lastName || user?.lastName].filter(Boolean).join(" ");
  const photo = user?.userProfile?.profilePicture || user?.profilePicture;

  return (
    <header data-day={greeting.phase} className="ky-daylight relative z-30 flex h-16 shrink-0 items-center gap-2 border-b border-gray-200 bg-white px-3 sm:px-4 md:gap-4 lg:px-6">
      {onOpenMenu && (
        <button type="button" onClick={onOpenMenu} aria-label="Open menu" className={cn(ICON_BUTTON, "-ml-1 lg:hidden")}>
          <Menu className="size-5" />
        </button>
      )}

      <div className="min-w-0 flex-1">
        <p className="hidden truncate text-[11px] leading-4 text-gray-500 sm:block">{workspace}</p>
        <p className="flex min-w-0 items-center gap-1.5 text-[15px] font-medium leading-6 text-gray-900">
          <DayPhaseIcon phase={greeting.phase} className="size-5 shrink-0" />
          <span className="truncate">
            {greeting.text}
            {firstName ? `, ${firstName}` : ""}
          </span>
        </p>
      </div>

      <KyraSearch accountId={accountId} />

      <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
        <QuickAddMenu
          label="Add"
          className="flex h-9 items-center gap-1.5 rounded-lg bg-[var(--ky-brand-solid)] px-2.5 text-sm font-semibold text-[var(--ky-brand-on-solid)] outline-none transition-colors hover:bg-[var(--ky-brand-solid-hover-light)] focus-visible:ring-2 focus-visible:ring-[var(--ky-brand-300)] disabled:cursor-not-allowed disabled:opacity-50 sm:px-3"
        />

        <KyraThemeToggle className="border-gray-200 bg-white text-gray-600 hover:text-gray-900" />

        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              onClick={() => setNotificationsOpen((open) => !open)}
              aria-label={bellCount > 0 ? `Notifications, ${bellCount} unread` : "Notifications"}
              className={ICON_BUTTON}
            >
              <Bell className="size-5" />
              {bellCount > 0 && (
                <span className="absolute right-0.5 top-0.5 grid h-4 min-w-4 place-items-center rounded-full border-2 border-white bg-red-500 px-0.5 text-[9px] font-bold leading-none text-white">
                  {bellCount > 99 ? "99+" : bellCount}
                </span>
              )}
            </button>
          </TooltipTrigger>
          <TooltipContent>Notifications</TooltipContent>
        </Tooltip>

        {SUPPORT_URL && (
          <Tooltip>
            <TooltipTrigger asChild>
              <a href={SUPPORT_URL} target="_blank" rel="noreferrer" aria-label="Help and support" className={cn(ICON_BUTTON, "hidden sm:grid")}>
                <CircleHelp className="size-5" />
              </a>
            </TooltipTrigger>
            <TooltipContent>Help and support</TooltipContent>
          </Tooltip>
        )}

        <Link to={`${SETTINGS}/profile`} aria-label="Your profile" className="ml-0.5 hidden rounded-full outline-none focus-visible:ring-2 focus-visible:ring-[var(--ky-brand-400)] sm:block">
          {photo ? (
            <img src={photo} alt="" className="size-8 rounded-full object-cover" />
          ) : (
            <span className="grid size-8 place-items-center rounded-full bg-[var(--ky-brand-solid)] text-[11px] font-bold text-[var(--ky-brand-on-solid)]">{initialsOf(name || user?.email)}</span>
          )}
        </Link>
      </div>

      <Notification open={notificationsOpen} setOpen={setNotificationsOpen} />
    </header>
  );
}
