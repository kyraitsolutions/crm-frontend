import { forwardRef, useCallback, useEffect, useState, type ComponentPropsWithoutRef } from "react";
import { Link } from "react-router-dom";
import { ChevronDown, ExternalLink, PanelLeftClose, PanelLeftOpen, type LucideIcon } from "lucide-react";

import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

// A page's own menu, docked beside the main sidebar (Settings, Notifications, …).
// From 1024px: a panel with foldable groups (icon, name, chevron) and their links on a
// guide line; the whole panel folds to a 64px icon rail with tooltips. Both are
// remembered on the device under `storageKey`. Below 1024px: a scrolling row of tabs.
// Colours use the --ky-* tokens, so it works in light and dark.

/** `external`: opens in a new tab (e.g. the live API docs). */
export type SubnavLink = { id: string; label: string; icon: LucideIcon; to: string; count?: number; external?: boolean };
export type SubnavGroup = { id: string; label: string; icon: LucideIcon; links: SubnavLink[] };

/** Router link, or a new-tab link for external pages. Forwards its ref (tooltips need it). */
const SubnavAnchor = forwardRef<HTMLAnchorElement, ComponentPropsWithoutRef<"a"> & { to: string; external?: boolean }>(function SubnavAnchor(
  { to, external, children, ...rest },
  ref,
) {
  if (external) {
    return (
      <a ref={ref} href={to} target="_blank" rel="noreferrer" {...rest}>
        {children}
        <ExternalLink className="ml-auto size-3.5 shrink-0 opacity-60" aria-label="(opens in a new tab)" />
      </a>
    );
  }
  return (
    <Link ref={ref} to={to} {...rest}>
      {children}
    </Link>
  );
});

const readJson = <T,>(key: string, fallback: T): T => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
};

export const useStored = <T,>(key: string, fallback: T) => {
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
  "group/row relative flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-[13px] leading-5 outline-none transition-colors hover:bg-gray-100 focus-visible:ring-2 focus-visible:ring-[var(--ky-brand-400)]";
const ACTIVE = "bg-[var(--ky-primary-subtle)] font-semibold text-[var(--ky-primary-text)] hover:bg-[var(--ky-primary-subtle)]";

const Count = ({ value, active }: { value?: number; active?: boolean }) =>
  value ? (
    <span
      className={cn(
        "ml-auto min-w-5 shrink-0 rounded-full px-1.5 text-center text-[11px] font-semibold leading-5",
        active ? "bg-[var(--ky-brand-500)] text-white" : "bg-gray-100 text-gray-600",
      )}
    >
      {value > 99 ? "99+" : value}
    </span>
  ) : null;

function GroupBlock({ group, activeId, open, onToggle }: { group: SubnavGroup; activeId?: string; open: boolean; onToggle: () => void }) {
  const Icon = group.icon;
  const holdsActive = group.links.some((link) => link.id === activeId);
  const panelId = `subnav-group-${group.id}`;
  return (
    <div>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={onToggle}
        className={cn(ROW, "font-semibold text-gray-900", holdsActive && !open && ACTIVE)}
      >
        <Icon className={cn("size-[18px] shrink-0 text-gray-500", holdsActive && "text-[var(--ky-primary-text)]")} />
        <span className="truncate">{group.label}</span>
        <ChevronDown className={cn("ml-auto size-4 shrink-0 text-gray-400 transition-transform", open && "rotate-180")} />
      </button>
      {open && (
        // Guide line under the group icon's centre (10px padding + 9px half icon).
        <ul id={panelId} className="ml-[19px] mt-1 space-y-1 border-l border-gray-200 py-0.5 pl-2.5">
          {group.links.map((link) => {
            const LinkIcon = link.icon;
            const active = link.id === activeId;
            return (
              <li key={link.id}>
                <SubnavAnchor
                  to={link.to}
                  external={link.external}
                  aria-current={active ? "page" : undefined}
                  className={cn(ROW, "gap-2.5 py-[7px] pl-2 text-gray-700 hover:text-gray-900", active && ACTIVE)}
                >
                  <span
                    aria-hidden
                    className={cn(
                      "absolute -left-[11px] bottom-1 top-1 w-0.5 rounded-full transition-colors",
                      active ? "bg-[var(--ky-brand-500)]" : "bg-transparent group-hover/row:bg-gray-300",
                    )}
                  />
                  <LinkIcon className={cn("size-4 shrink-0 text-gray-500 group-hover/row:text-gray-700", active && "text-[var(--ky-primary-text)]")} />
                  <span className="truncate">{link.label}</span>
                  <Count value={link.count} active={active} />
                </SubnavAnchor>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export function KyraSubnavPanel({
  label,
  title,
  subtitle,
  groups,
  activeId,
  storageKey,
}: {
  /** Accessible name of the menu, e.g. "Settings". */
  label: string;
  title: string;
  subtitle?: string;
  groups: SubnavGroup[];
  activeId?: string;
  /** Prefix for the remembered state: `${storageKey}.collapsed`, `${storageKey}.closedGroups`. */
  storageKey: string;
}) {
  const [collapsed, setCollapsed] = useStored<boolean>(`${storageKey}.collapsed`, false);
  const [closed, setClosed] = useStored<string[]>(`${storageKey}.closedGroups`, []);
  const activeGroup = groups.find((group) => group.links.some((link) => link.id === activeId))?.id;

  // Opening a page (from the top bar, a link, …) opens its group.
  useEffect(() => {
    if (activeGroup && closed.includes(activeGroup)) setClosed(closed.filter((id) => id !== activeGroup));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeGroup]);

  const toggleGroup = (id: string) => setClosed(closed.includes(id) ? closed.filter((item) => item !== id) : [...closed, id]);
  const ToggleIcon = collapsed ? PanelLeftOpen : PanelLeftClose;
  const menuName = title.toLowerCase();

  return (
    <aside className={cn("hidden shrink-0 border-r border-gray-200 bg-white transition-[width] duration-200 lg:block", collapsed ? "w-16" : "w-64")}>
      <nav aria-label={label} className="hide-scrollbar sticky top-0 max-h-[calc(100dvh-4rem)] overflow-y-auto px-3 pb-6 pt-5">
        <div className={cn("mb-4 flex items-center", collapsed ? "justify-center" : "justify-between gap-2 pl-1")}>
          {!collapsed && (
            <div className="min-w-0">
              <p className="text-[15px] font-semibold leading-5 text-gray-900">{title}</p>
              {subtitle && <p className="mt-0.5 truncate text-[11px] text-gray-500">{subtitle}</p>}
            </div>
          )}
          <button
            type="button"
            onClick={() => setCollapsed(!collapsed)}
            aria-label={collapsed ? `Expand ${menuName} menu` : `Collapse ${menuName} menu`}
            title={collapsed ? "Expand menu" : "Collapse menu"}
            className="grid size-8 shrink-0 place-items-center rounded-lg text-gray-500 outline-none hover:bg-gray-100 hover:text-gray-900 focus-visible:ring-2 focus-visible:ring-[var(--ky-brand-400)]"
          >
            <ToggleIcon className="size-[18px]" />
          </button>
        </div>

        {collapsed ? (
          <div className="space-y-3">
            {groups.map((group, index) => (
              <ul key={group.id} aria-label={group.label} className={cn("space-y-1", index > 0 && "border-t border-gray-200 pt-3")}>
                {group.links.map((link) => {
                  const LinkIcon = link.icon;
                  const active = link.id === activeId;
                  return (
                    <li key={link.id}>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <SubnavAnchor
                            to={link.to}
                            external={link.external}
                            aria-label={link.count ? `${link.label}, ${link.count} unread` : link.label}
                            aria-current={active ? "page" : undefined}
                            className={cn(ROW, "justify-center px-0 py-2.5 text-gray-600", active && ACTIVE)}
                          >
                            <LinkIcon className={cn("size-[18px] shrink-0", active && "text-[var(--ky-primary-text)]")} />
                            {Boolean(link.count) && (
                              <span aria-hidden className="absolute right-2 top-1.5 size-2 rounded-full bg-[var(--ky-brand-500)] ring-2 ring-white" />
                            )}
                          </SubnavAnchor>
                        </TooltipTrigger>
                        <TooltipContent side="right">
                          {link.label}
                          {link.count ? ` · ${link.count}` : ""}
                        </TooltipContent>
                      </Tooltip>
                    </li>
                  );
                })}
              </ul>
            ))}
          </div>
        ) : (
          <div className="space-y-2">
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
export function KyraSubnavTabs({ label, groups, activeId, className }: { label: string; groups: SubnavGroup[]; activeId?: string; className?: string }) {
  return (
    <nav
      aria-label={label}
      className={cn("-mx-4 mb-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:-mx-6 sm:px-6 lg:hidden [&::-webkit-scrollbar]:hidden", className)}
    >
      {groups.flatMap((group) => group.links).map((link) => {
        const LinkIcon = link.icon;
        const active = link.id === activeId;
        return (
          <SubnavAnchor
            key={link.id}
            to={link.to}
            external={link.external}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex shrink-0 items-center gap-2 whitespace-nowrap rounded-lg border border-gray-200 bg-white px-3 py-2 text-[13px] leading-5 text-gray-700 outline-none hover:bg-gray-50 focus-visible:ring-2 focus-visible:ring-[var(--ky-brand-400)]",
              active && "border-[var(--ky-brand-300)] bg-[var(--ky-primary-subtle)] font-semibold text-[var(--ky-primary-text)]",
            )}
          >
            <LinkIcon className="size-4 shrink-0 opacity-80" />
            {link.label}
            <Count value={link.count} active={active} />
          </SubnavAnchor>
        );
      })}
    </nav>
  );
}
