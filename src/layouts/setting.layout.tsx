import { useCallback, useEffect, useMemo, useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { ChevronDown, PanelLeftClose, PanelLeftOpen } from "lucide-react";

import Header from "@/components/setting/Header";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { activeSettingsLink, settingsGroupsFor, type TSettingsGroup } from "@/pages/Settings/settings-nav";
import { useAccountAccessStore } from "@/stores/account-access.store";

// Settings (Figma 12:7522). From 1024px the menu is a panel docked beside the main sidebar,
// built like the sidebar's groups: a row per group (icon, name, open/close) and its pages on
// a guide line, the open page marked in the brand colour. The panel folds to an icon rail;
// both the rail and closed groups are remembered on the device. Below 1024px: a scrolling
// row of tabs above the page.
// Tool pages under /settings (WhatsApp, chatflows, integrations, …) are opened from the main
// sidebar and keep their own header and full width.

const RAIL_KEY = "kyra.settings.collapsed";
const CLOSED_KEY = "kyra.settings.closedGroups";

const readJson = <T,>(key: string, fallback: T): T => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
};

const useStored = <T,>(key: string, fallback: T) => {
  const [value, setValue] = useState<T>(() => readJson(key, fallback));
  const update = useCallback(
    (next: T) => {
      setValue(next);
      try {
        localStorage.setItem(key, JSON.stringify(next));
      } catch {
        /* private mode: keep it for this visit */
      }
    },
    [key],
  );
  return [value, update] as const;
};

const ROW =
  "group/row relative flex w-full items-center gap-2.5 rounded-lg px-2.5 py-[7px] text-[13px] leading-5 outline-none transition-colors hover:bg-gray-100 focus-visible:ring-2 focus-visible:ring-[var(--ky-brand-400)]";
const ACTIVE = "bg-[var(--ky-brand-50)] font-semibold text-[var(--ky-brand-900)] hover:bg-[var(--ky-brand-50)]";

function useSettingsGroups() {
  const permissions = useAccountAccessStore((state) => state.permissions);
  return useMemo(() => settingsGroupsFor(permissions ?? []), [permissions]);
}

function GroupBlock({ group, activeId, open, onToggle }: { group: TSettingsGroup; activeId?: string; open: boolean; onToggle: () => void }) {
  const Icon = group.icon;
  const holdsActive = group.links.some((link) => link.id === activeId);
  const panelId = `settings-group-${group.id}`;
  return (
    <div>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={onToggle}
        className={cn(ROW, "font-semibold text-gray-900", holdsActive && !open && ACTIVE)}
      >
        <Icon className={cn("size-[18px] shrink-0 text-gray-500", holdsActive && "text-[var(--ky-brand-600)]")} />
        <span className="truncate">{group.label}</span>
        <ChevronDown className={cn("ml-auto size-4 shrink-0 text-gray-400 transition-transform", open && "rotate-180")} />
      </button>
      {open && (
        // Guide line under the group icon's centre (10px padding + 9px half icon).
        <ul id={panelId} className="ml-[19px] mt-0.5 space-y-0.5 border-l border-gray-200 py-0.5 pl-2.5">
          {group.links.map((link) => {
            const LinkIcon = link.icon;
            const active = link.id === activeId;
            return (
              <li key={link.id}>
                <NavLink to={link.to} className={cn(ROW, "gap-2 py-1.5 pl-2 text-gray-700 hover:text-gray-900", active && ACTIVE)}>
                  <span
                    aria-hidden
                    className={cn(
                      "absolute -left-[11px] bottom-1 top-1 w-0.5 rounded-full transition-colors",
                      active ? "bg-[var(--ky-brand-500)]" : "bg-transparent group-hover/row:bg-gray-300",
                    )}
                  />
                  <LinkIcon className={cn("size-4 shrink-0 text-gray-500 group-hover/row:text-gray-700", active && "text-[var(--ky-brand-600)]")} />
                  <span className="truncate">{link.label}</span>
                </NavLink>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function SettingsPanel({ activeId }: { activeId?: string }) {
  const groups = useSettingsGroups();
  const [collapsed, setCollapsed] = useStored<boolean>(RAIL_KEY, false);
  const [closed, setClosed] = useStored<string[]>(CLOSED_KEY, []);
  const activeGroup = groups.find((group) => group.links.some((link) => link.id === activeId))?.id;

  // Opening a page (from the top bar, a link, …) opens its group.
  useEffect(() => {
    if (activeGroup && closed.includes(activeGroup)) setClosed(closed.filter((id) => id !== activeGroup));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeGroup]);

  const toggleGroup = (id: string) => setClosed(closed.includes(id) ? closed.filter((item) => item !== id) : [...closed, id]);
  const ToggleIcon = collapsed ? PanelLeftOpen : PanelLeftClose;

  return (
    <aside
      className={cn(
        "hidden shrink-0 border-r border-gray-200 bg-white transition-[width] duration-200 lg:block",
        collapsed ? "w-16" : "w-60",
      )}
    >
      <nav aria-label="Settings" className="hide-scrollbar sticky top-0 max-h-dvh overflow-y-auto px-3 pb-6 pt-4">
        <div className={cn("mb-3 flex items-center", collapsed ? "justify-center" : "justify-between pl-1")}>
          {!collapsed && (
            <div className="min-w-0">
              <p className="text-[15px] font-bold leading-5 text-gray-900">Settings</p>
              <p className="truncate text-[11px] text-gray-500">Account and workspace</p>
            </div>
          )}
          <button
            type="button"
            onClick={() => setCollapsed(!collapsed)}
            aria-label={collapsed ? "Expand settings menu" : "Collapse settings menu"}
            title={collapsed ? "Expand menu" : "Collapse menu"}
            className="grid size-8 shrink-0 place-items-center rounded-lg text-gray-500 outline-none hover:bg-gray-100 hover:text-gray-900 focus-visible:ring-2 focus-visible:ring-[var(--ky-brand-400)]"
          >
            <ToggleIcon className="size-[18px]" />
          </button>
        </div>

        {collapsed ? (
          <div className="space-y-2">
            {groups.map((group, index) => (
              <ul key={group.id} aria-label={group.label} className={cn("space-y-0.5", index > 0 && "border-t border-gray-200 pt-2")}>
                {group.links.map((link) => {
                  const LinkIcon = link.icon;
                  const active = link.id === activeId;
                  return (
                    <li key={link.id}>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <NavLink to={link.to} aria-label={link.label} className={cn(ROW, "justify-center px-0 py-2 text-gray-600", active && ACTIVE)}>
                            <LinkIcon className={cn("size-[18px] shrink-0", active && "text-[var(--ky-brand-600)]")} />
                          </NavLink>
                        </TooltipTrigger>
                        <TooltipContent side="right">{link.label}</TooltipContent>
                      </Tooltip>
                    </li>
                  );
                })}
              </ul>
            ))}
          </div>
        ) : (
          <div className="space-y-1">
            {groups.map((group) => (
              <GroupBlock key={group.id} group={group} activeId={activeId} open={!closed.includes(group.id)} onToggle={() => toggleGroup(group.id)} />
            ))}
          </div>
        )}
      </nav>
    </aside>
  );
}

/** Phones and tablets: one scrolling row of tabs. */
function SettingsTabs() {
  const groups = useSettingsGroups();
  return (
    <nav aria-label="Settings pages" className="-mx-4 mb-4 flex gap-1.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:-mx-6 sm:px-6 lg:hidden">
      {groups.flatMap((group) => group.links).map((link) => {
        const LinkIcon = link.icon;
        return (
          <NavLink
            key={link.id}
            to={link.to}
            className={({ isActive }) =>
              cn(
                "flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-[13px] leading-5 text-gray-700 outline-none hover:bg-gray-50 focus-visible:ring-2 focus-visible:ring-[var(--ky-brand-400)]",
                isActive && "border-[var(--ky-brand-200)] bg-[var(--ky-brand-50)] font-semibold text-[var(--ky-brand-900)]",
              )
            }
          >
            <LinkIcon className="size-4 shrink-0 opacity-80" />
            {link.label}
          </NavLink>
        );
      })}
    </nav>
  );
}

const SettingLayout = () => {
  const { pathname } = useLocation();
  const active = activeSettingsLink(pathname);

  if (!active) {
    // The hub (/settings) and tool pages: unchanged.
    return (
      <div className="flex min-h-full">
        <main className="w-full bg-gray-50">
          <Header />
          <Outlet />
        </main>
      </div>
    );
  }

  return (
    <div className="flex min-h-full bg-gray-50">
      <SettingsPanel activeId={active.id} />
      <section className="min-w-0 flex-1 px-4 py-5 sm:px-6 lg:px-7">
        <SettingsTabs />
        <Outlet />
      </section>
    </div>
  );
};

export { SettingLayout };
