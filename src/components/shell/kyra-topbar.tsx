import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Bell, CircleHelp, Menu, Moon, Search, Sun, Sunrise, Sunset, X, type LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import { ROUTES } from "@/constants/routes";
import { useAuthStore } from "@/stores";
import { useAccountsStore } from "@/stores/accounts.store";
import Notification from "@/pages/Notification/Notification";
import { useNotificationStore } from "@/pages/Notification/store/notification.store";
import GlobalSearch from "@/components/globalSearch/GlobalSearch";
import { QuickAddMenu } from "@/components/quick-add-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { KyraThemeToggle } from "@/components/kyra";

import { activeSettingsLink } from "@/pages/Settings/settings-nav";

import { initialsOf, useNav } from "./kyra-sidebar";

// Top bar (Figma "N2 Shell"): workspace + a time-of-day greeting, search (⌘K / Ctrl K),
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

/** "Good morning" 5–11 · "Good afternoon" 12–16 · "Good evening" 17–20 and at night, with an icon. */
export const greetingFor = (hour: number): { text: string; icon: LucideIcon; tone: string } => {
  if (hour >= 5 && hour < 12) return { text: "Good morning", icon: Sunrise, tone: "text-amber-500" };
  if (hour >= 12 && hour < 17) return { text: "Good afternoon", icon: Sun, tone: "text-amber-500" };
  if (hour >= 17 && hour < 21) return { text: "Good evening", icon: Sunset, tone: "text-orange-500" };
  return { text: "Good evening", icon: Moon, tone: "text-indigo-400" };
};

/** The hour, re-read every minute so the greeting turns over while the app stays open. */
const useHour = () => {
  const [hour, setHour] = useState(() => new Date().getHours());
  useEffect(() => {
    const timer = window.setInterval(() => setHour(new Date().getHours()), 60_000);
    return () => window.clearInterval(timer);
  }, []);
  return hour;
};

const isMac = () => typeof navigator !== "undefined" && /mac|iphone|ipad/i.test(navigator.platform || navigator.userAgent);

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
  const hour = useHour();
  const greeting = greetingFor(hour);
  const GreetingIcon = greeting.icon;

  useEffect(() => {
    document.title = title === "Dashboard" ? "Kyra AI CRM" : `${title} · Kyra AI CRM`;
  }, [title]);

  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [debounced, setDebounced] = useState("");
  const [resultsOpen, setResultsOpen] = useState(false);
  const [mobileSearch, setMobileSearch] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // One request per pause in typing, not per key.
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(query.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [query]);
  useEffect(() => setResultsOpen(debounced.length > 0), [debounced]);

  const focusSearch = () => {
    setMobileSearch(true);
    window.requestAnimationFrame(() => inputRef.current?.focus());
  };

  // ⌘K / Ctrl K jumps to search from anywhere.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        focusSearch();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const clearSearch = () => {
    setQuery("");
    setDebounced("");
    setResultsOpen(false);
    setMobileSearch(false);
  };

  const firstName = (user?.userProfile?.firstName || user?.firstName || "").trim();
  const name = [user?.userProfile?.firstName || user?.firstName, user?.userProfile?.lastName || user?.lastName].filter(Boolean).join(" ");
  const photo = user?.userProfile?.profilePicture || user?.profilePicture;

  return (
    <header className="relative z-30 flex h-16 shrink-0 items-center gap-2 border-b border-gray-200 bg-white px-3 sm:px-4 lg:px-6">
      {onOpenMenu && (
        <button type="button" onClick={onOpenMenu} aria-label="Open menu" className={cn(ICON_BUTTON, "-ml-1 lg:hidden")}>
          <Menu className="size-5" />
        </button>
      )}

      <div className={cn("min-w-0 flex-1", mobileSearch && "hidden md:block")}>
        <p className="hidden truncate text-[11px] leading-4 text-gray-500 sm:block">{workspace}</p>
        <p className="flex min-w-0 items-center gap-1.5 text-[15px] font-medium leading-6 text-gray-900">
          <GreetingIcon className={cn("size-4 shrink-0", greeting.tone)} aria-hidden />
          <span className="truncate">
            {greeting.text}
            {firstName ? `, ${firstName}` : ""}
          </span>
        </p>
      </div>

      {/* Search: a field from md up; below md an icon that opens it in place of the title. */}
      <div className={cn("relative md:block md:w-64 lg:w-80", mobileSearch ? "block min-w-0 flex-1" : "hidden")}>
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-gray-400" />
        <input
          ref={inputRef}
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => event.key === "Escape" && clearSearch()}
          onBlur={() => !query && setMobileSearch(false)}
          placeholder="Search leads and contacts"
          aria-label="Search leads and contacts"
          className="h-9 w-full rounded-lg border border-gray-200 bg-gray-50 pl-9 pr-14 text-sm text-gray-900 outline-none placeholder:text-gray-400 focus:border-[var(--ky-brand-400)] focus:bg-white focus:ring-2 focus:ring-[var(--ky-brand-100)] [&::-webkit-search-cancel-button]:hidden"
        />
        {query ? (
          <button type="button" onClick={clearSearch} aria-label="Clear search" className="absolute right-2 top-1/2 grid size-6 -translate-y-1/2 place-items-center rounded text-gray-400 hover:text-gray-700">
            <X className="size-4" />
          </button>
        ) : (
          <kbd className="pointer-events-none absolute right-2 top-1/2 hidden -translate-y-1/2 rounded border border-gray-200 bg-white px-1.5 text-[10px] font-medium text-gray-500 md:block">
            {isMac() ? "⌘K" : "Ctrl K"}
          </kbd>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
        {!mobileSearch && (
          <button type="button" onClick={focusSearch} aria-label="Search" className={cn(ICON_BUTTON, "md:hidden")}>
            <Search className="size-5" />
          </button>
        )}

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
            <span className="grid size-8 place-items-center rounded-full bg-[var(--ky-brand-50)] text-[11px] font-bold text-[var(--ky-brand-700)]">{initialsOf(name || user?.email)}</span>
          )}
        </Link>
      </div>

      <Notification open={notificationsOpen} setOpen={setNotificationsOpen} />
      <GlobalSearch search={debounced} openSearch={resultsOpen} setOpenSearch={(open: boolean) => (open ? setResultsOpen(true) : clearSearch())} />
    </header>
  );
}
