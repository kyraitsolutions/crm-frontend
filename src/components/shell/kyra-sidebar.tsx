import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Check, ChevronDown, ChevronsUpDown, LogOut, PanelLeftClose, PanelLeftOpen, Search, Settings, UserRound } from "lucide-react";

import { cn } from "@/lib/utils";
import { ACCOUNT_PATHS, ROUTES } from "@/constants/routes";
import { useSubscription } from "@/hooks/useSubscription";
import { AuthStoreManager, useAuthStore } from "@/stores";
import { useAccountAccessStore } from "@/stores/account-access.store";
import { useAccountsStore } from "@/stores/accounts.store";
import { clearSession } from "@/pages/Auth/utils/auth-session";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { SubscriptionLimits, SubscriptionUsage } from "@/types/subscription.type";
import { useCareersEnabled } from "@/pages/Careers/careers.api";

import { buildNav, findActive, FOOTER_NAV, type TNavItem, type TNavLink } from "./nav-config";

// The app sidebar (Figma "N2 Shell", 12:1028 expanded / 12:1143 rail).
// Always dark navy, whatever the page theme; the accent follows the brand colour (--ky-brand-*).

const SETTINGS = `${ROUTES.DASHBOARD}/settings`;
const COLLAPSED_KEY = "kyra.sidebar.collapsed";

/** Rail (72px) or full (264px), remembered on this device. */
export const useSidebarCollapsed = () => {
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(COLLAPSED_KEY) === "1";
    } catch {
      return false;
    }
  });
  const toggle = () =>
    setCollapsed((value) => {
      try {
        localStorage.setItem(COLLAPSED_KEY, value ? "0" : "1");
      } catch {
        // Storage blocked: the choice lasts for this visit only.
      }
      return !value;
    });
  return { collapsed, toggle };
};

/** The navigation for the signed-in user and the link that matches the URL. */
export const useNav = () => {
  const { pathname } = useLocation();
  const accountId = useAuthStore((state) => state.accountId);
  const permissions = useAccountAccessStore((state) => state.permissions);
  const careers = useCareersEnabled(accountId);
  const sections = useMemo(() => buildNav(accountId, permissions ?? [], { careers: !!careers }), [accountId, permissions, careers]);
  const active = useMemo(() => findActive(sections, pathname), [sections, pathname]);
  return { sections, active, accountId };
};

export const initialsOf = (text?: string | null) =>
  (text || "")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase())
    .join("") || "K";

export const useSignOut = () => {
  const navigate = useNavigate();
  return () => {
    clearSession();
    navigate("/login", { replace: true });
  };
};

// ---------- pieces ----------

const ROW =
  "group/row flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-[13px] leading-5 text-[#e2e8f0] outline-none transition-colors hover:bg-white/5 focus-visible:ring-2 focus-visible:ring-[var(--ky-brand-400)]";
const ROW_ACTIVE = "bg-[color-mix(in_srgb,var(--ky-brand-700)_24%,#0f172a)] font-semibold text-[var(--ky-brand-200)] hover:bg-[color-mix(in_srgb,var(--ky-brand-700)_30%,#0f172a)]";
/** One square, centred cell for every icon in the rail, so they all line up. */
const RAIL_CELL = "mx-auto h-10 w-10 justify-center gap-0 p-0";
const ICON = "size-[18px] shrink-0 text-[#cbd5e1]";
const ICON_ACTIVE = "text-[var(--ky-brand-300)]";

const Badge = ({ value }: { value?: number }) =>
  value ? (
    <span className="ml-auto rounded-full bg-[#334155] px-1.5 text-[10px] font-semibold leading-4 text-[#f1f5f9]">{value > 99 ? "99+" : value}</span>
  ) : null;

function Logo({ collapsed }: { collapsed: boolean }) {
  return (
    <Link to={ROUTES.DASHBOARD} className="flex items-center gap-2.5 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-[var(--ky-brand-400)]" aria-label="Kyra home">
      <span className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-[var(--ky-brand-700)] text-lg font-bold text-white">K</span>
      {!collapsed && <span className="text-[22px] font-bold tracking-tight text-white">Kyra</span>}
    </Link>
  );
}

function WorkspaceSwitcher({ collapsed, onNavigate }: { collapsed: boolean; onNavigate?: () => void }) {
  const navigate = useNavigate();
  const accounts = useAccountsStore((state) => state.accounts) ?? [];
  const accountId = useAuthStore((state) => state.accountId);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const current = accounts.find((account) => String(account.id) === String(accountId));
  const filtered = accounts.filter((account) => account.accountName?.toLowerCase().includes(query.trim().toLowerCase()));

  const choose = (id: string, name: string) => {
    const auth = new AuthStoreManager();
    auth.setLastSlugPath(window.location.pathname);
    auth.setAccountName(name);
    auth.setAccountId(id);
    setOpen(false);
    setQuery("");
    onNavigate?.();
    navigate(ACCOUNT_PATHS.byId(id));
  };

  const chip = (
    <span className="grid size-7 shrink-0 place-items-center rounded-md bg-[var(--ky-brand-solid)] text-[11px] font-bold text-[var(--ky-brand-on-solid)]">
      {initialsOf(current?.accountName)}
    </span>
  );

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={`Workspace: ${current?.accountName || "none selected"}. Switch workspace`}
          className={cn(
            "flex w-full items-center gap-2.5 rounded-lg bg-[#1e293b] text-left outline-none transition-colors hover:bg-[#334155]/80 focus-visible:ring-2 focus-visible:ring-[var(--ky-brand-400)]",
            collapsed ? RAIL_CELL : "h-11 px-2",
          )}
        >
          {chip}
          {!collapsed && (
            <>
              <span className="min-w-0 flex-1">
                <span className="block text-[10px] font-medium uppercase tracking-wide text-[#94a3b8]">Workspace</span>
                <span className="block truncate text-[13px] font-semibold text-white">{current?.accountName || "Select a workspace"}</span>
              </span>
              <ChevronsUpDown className="size-4 shrink-0 text-[#94a3b8]" />
            </>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent side={collapsed ? "right" : "bottom"} align="start" className="w-72 p-2">
        <label className="flex items-center gap-2 rounded-md border px-2">
          <Search className="size-4 text-gray-400" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Find a workspace"
            className="h-9 w-full bg-transparent text-sm outline-none"
            aria-label="Find a workspace"
          />
        </label>
        <div className="mt-2 max-h-72 space-y-0.5 overflow-y-auto" role="listbox" aria-label="Workspaces">
          {filtered.length === 0 && <p className="px-2 py-4 text-center text-xs text-gray-500">No workspace matches “{query}”.</p>}
          {filtered.map((account) => {
            const selected = String(account.id) === String(accountId);
            return (
              <button
                key={account.id}
                type="button"
                role="option"
                aria-selected={selected}
                onClick={() => choose(String(account.id), account.accountName)}
                className={cn("flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-gray-100", selected && "bg-gray-50")}
              >
                <span className="grid size-7 shrink-0 place-items-center rounded-md bg-[var(--ky-brand-solid)] text-[11px] font-bold text-[var(--ky-brand-on-solid)]">
                  {initialsOf(account.accountName)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium text-gray-900">{account.accountName}</span>
                  {account.email && <span className="block truncate text-xs text-gray-500">{account.email}</span>}
                </span>
                {selected && <Check className="size-4 text-[var(--ky-brand-700)]" />}
              </button>
            );
          })}
        </div>
        <div className="mt-2 border-t pt-2">
          <Link
            to={`${SETTINGS}/workspace`}
            onClick={() => {
              setOpen(false);
              onNavigate?.();
            }}
            className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm text-gray-700 hover:bg-gray-100"
          >
            <Settings className="size-4" /> Manage workspaces
          </Link>
        </div>
      </PopoverContent>
    </Popover>
  );
}

/** Rail: an icon that opens its sub-pages beside it (Figma 12:1143). */
function RailFlyout({ item, activeChild, active, onNavigate }: { item: TNavItem; activeChild?: TNavLink; active: boolean; onNavigate?: () => void }) {
  const [open, setOpen] = useState(false);
  const closeTimer = useRef<number | undefined>(undefined);
  const hold = () => window.clearTimeout(closeTimer.current);
  const leave = () => {
    hold();
    closeTimer.current = window.setTimeout(() => setOpen(false), 150);
  };
  useEffect(() => hold, []);
  const Icon = item.icon;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={item.label}
          onPointerEnter={(event) => {
            if (event.pointerType !== "mouse") return;
            hold();
            setOpen(true);
          }}
          onPointerLeave={leave}
          className={cn(ROW, RAIL_CELL, active && ROW_ACTIVE)}
        >
          <Icon className={cn(ICON, active && ICON_ACTIVE)} />
        </button>
      </PopoverTrigger>
      <PopoverContent
        side="right"
        align="start"
        sideOffset={10}
        onPointerEnter={hold}
        onPointerLeave={leave}
        onOpenAutoFocus={(event) => event.preventDefault()}
        className="w-56 border-[#334155] bg-[#0f172a] p-1.5 text-[#e2e8f0]"
      >
        <p className="px-2.5 pb-1 pt-1.5 text-[10px] font-bold uppercase tracking-wider text-[#94a3b8]">{item.label}</p>
        {item.children?.map((child) => (
          <Link
            key={child.id}
            to={child.to}
            onClick={() => {
              setOpen(false);
              onNavigate?.();
            }}
            aria-current={activeChild?.id === child.id ? "page" : undefined}
            className={cn(ROW, "gap-2.5 py-[7px]", activeChild?.id === child.id && ROW_ACTIVE)}
          >
            {child.icon && <child.icon className={cn("size-4 shrink-0 text-[#94a3b8]", activeChild?.id === child.id && ICON_ACTIVE)} />}
            {child.label}
            <Badge value={child.badge} />
          </Link>
        ))}
      </PopoverContent>
    </Popover>
  );
}

function NavRow({
  item,
  collapsed,
  activeItem,
  activeChild,
  onNavigate,
}: {
  item: TNavItem;
  collapsed: boolean;
  activeItem?: TNavItem;
  activeChild?: TNavLink;
  onNavigate?: () => void;
}) {
  const isActive = activeItem?.id === item.id;
  const [expanded, setExpanded] = useState(isActive);
  useEffect(() => {
    if (isActive) setExpanded(true);
  }, [isActive]);
  const Icon = item.icon;

  if (collapsed) {
    if (item.children) return <RailFlyout item={item} active={isActive} activeChild={isActive ? activeChild : undefined} onNavigate={onNavigate} />;
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <Link to={item.to} onClick={onNavigate} aria-label={item.label} aria-current={isActive ? "page" : undefined} className={cn(ROW, RAIL_CELL, isActive && ROW_ACTIVE)}>
            <Icon className={cn(ICON, isActive && ICON_ACTIVE)} />
          </Link>
        </TooltipTrigger>
        <TooltipContent side="right">{item.label}</TooltipContent>
      </Tooltip>
    );
  }

  if (!item.children) {
    return (
      <Link to={item.to} onClick={onNavigate} aria-current={isActive ? "page" : undefined} className={cn(ROW, isActive && ROW_ACTIVE)}>
        <Icon className={cn(ICON, isActive && ICON_ACTIVE)} />
        <span className="truncate">{item.label}</span>
        <Badge value={item.badge} />
      </Link>
    );
  }

  const panelId = `nav-${item.id}`;
  return (
    <div>
      <button
        type="button"
        aria-expanded={expanded}
        aria-controls={panelId}
        onClick={() => setExpanded((value) => !value)}
        className={cn(ROW, isActive && !expanded && ROW_ACTIVE, isActive && expanded && "font-semibold text-white")}
      >
        <Icon className={cn(ICON, isActive && ICON_ACTIVE)} />
        <span className="truncate">{item.label}</span>
        <ChevronDown className={cn("ml-auto size-4 shrink-0 text-[#94a3b8] transition-transform", expanded && "rotate-180")} />
      </button>
      {expanded && (
        // Guide line under the parent icon's centre (10px padding + 9px half icon);
        // the active sub-page lights its piece of the line in the brand colour.
        <div id={panelId} className="relative ml-[19px] mt-1 space-y-1 border-l border-[#3f4b5f] py-0.5 pl-2.5">
          {item.children.map((child) => {
            const childActive = isActive && activeChild?.id === child.id;
            const ChildIcon = child.icon;
            return (
              <Link
                key={child.id}
                to={child.to}
                onClick={onNavigate}
                aria-current={childActive ? "page" : undefined}
                className={cn(ROW, "relative gap-2.5 py-[7px] pl-2 text-[12.5px] text-[#cbd5e1] hover:text-white", childActive && ROW_ACTIVE)}
              >
                <span
                  aria-hidden
                  className={cn(
                    "absolute -left-[11px] top-1 bottom-1 w-0.5 rounded-full transition-colors",
                    childActive ? "bg-[var(--ky-brand-400)]" : "bg-transparent group-hover/row:bg-[#64748b]",
                  )}
                />
                {ChildIcon && <ChildIcon className={cn("size-4 shrink-0 text-[#94a3b8] group-hover/row:text-[#cbd5e1]", childActive && ICON_ACTIVE)} />}
                <span className="truncate">{child.label}</span>
                <Badge value={child.badge} />
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}

const METERS: { label: string; used: keyof SubscriptionUsage; limit: keyof SubscriptionLimits }[] = [
  { label: "leads", used: "leads", limit: "leadsPerMonth" },
  { label: "WhatsApp messages", used: "whatsappMessages", limit: "whatsappMessagesPerMonth" },
  { label: "AI conversations", used: "aiConversations", limit: "aiConversationsPerMonth" },
  { label: "emails", used: "emails", limit: "emailsPerMonth" },
];

/** The monthly allowance closest to running out (unlimited ones, limit ≤ 0, are skipped). */
export const highestUsage = (usage?: Partial<SubscriptionUsage>, limits?: Partial<SubscriptionLimits>) => {
  let top: { label: string; percent: number } | undefined;
  for (const meter of METERS) {
    const limit = Number(limits?.[meter.limit] ?? 0);
    if (!(limit > 0)) continue;
    const percent = Math.min(100, Math.round((Number(usage?.[meter.used] ?? 0) / limit) * 100));
    if (!top || percent > top.percent) top = { label: meter.label, percent };
  }
  return top;
};

/** How much of the trial has gone, 0–100. */
export const trialElapsed = (start?: string | null, end?: string | null, now = Date.now()) => {
  const from = start ? Date.parse(start) : NaN;
  const to = end ? Date.parse(end) : NaN;
  if (!Number.isFinite(from) || !Number.isFinite(to) || to <= from) return 0;
  return Math.max(0, Math.min(100, Math.round(((now - from) / (to - from)) * 100)));
};

function PlanCard({ onNavigate }: { onNavigate?: () => void }) {
  const { subscription, plan, isTrial, isExpired, trialDaysRemaining, usage, limits, loading } = useSubscription();
  if (loading && !subscription) return null;
  const top = highestUsage(usage, limits);
  const percent = isTrial ? trialElapsed(subscription?.trial?.trialStartAt, subscription?.trial?.trialEndAt) : (top?.percent ?? 0);
  const line = isExpired
    ? "Plan expired, renew to keep going"
    : isTrial
      ? `${trialDaysRemaining} ${trialDaysRemaining === 1 ? "day" : "days"} left in your trial`
      : top
        ? `${top.percent}% of monthly ${top.label} used`
        : "Unlimited usage";

  return (
    <Link
      to={`${SETTINGS}/my-plan`}
      onClick={onNavigate}
      className="block rounded-xl bg-[#1e293b] p-3 outline-none transition-colors hover:bg-[#334155]/80 focus-visible:ring-2 focus-visible:ring-[var(--ky-brand-400)]"
    >
      <span className="flex items-center justify-between gap-2">
        <span className="truncate text-[13px] font-semibold text-white">{isTrial ? "Free trial" : plan?.name || "No plan"}</span>
        <span className="text-[11px] font-semibold text-[var(--ky-brand-300)]">{isExpired || isTrial ? "Upgrade" : "Manage"}</span>
      </span>
      <span
        className="mt-2 block h-[5px] overflow-hidden rounded-full bg-[#334155]"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        aria-label={line}
      >
        <span className={cn("block h-full rounded-full", percent >= 90 || isExpired ? "bg-red-400" : "bg-[var(--ky-brand-700)]")} style={{ width: `${isExpired ? 100 : percent}%` }} />
      </span>
      <span className="mt-1.5 block text-[11px] text-[#94a3b8]">{line}</span>
    </Link>
  );
}

function UserMenu({ collapsed, onNavigate }: { collapsed: boolean; onNavigate?: () => void }) {
  const user = useAuthStore((state) => state.user);
  const signOut = useSignOut();
  const navigate = useNavigate();
  const name = [user?.userProfile?.firstName || user?.firstName, user?.userProfile?.lastName || user?.lastName].filter(Boolean).join(" ");
  const photo = user?.userProfile?.profilePicture || user?.profilePicture;
  const avatar = photo ? (
    <img src={photo} alt="" className="size-8 shrink-0 rounded-full object-cover" />
  ) : (
    <span className="grid size-8 shrink-0 place-items-center rounded-full bg-[#334155] text-[11px] font-bold text-[#f1f5f9]">{initialsOf(name || user?.email)}</span>
  );

  const go = (to: string) => {
    onNavigate?.();
    navigate(to);
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={`Account menu for ${name || user?.email || "you"}`}
          className={cn("flex w-full items-center gap-2.5 rounded-lg p-1.5 text-left outline-none hover:bg-white/5 focus-visible:ring-2 focus-visible:ring-[var(--ky-brand-400)]", collapsed && "mx-auto w-auto justify-center")}
        >
          {avatar}
          {!collapsed && (
            <>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13px] font-semibold capitalize text-white">{name || "Your account"}</span>
                <span className="block truncate text-[11px] text-[#94a3b8]">{user?.email}</span>
              </span>
              <ChevronsUpDown className="size-4 shrink-0 text-[#94a3b8]" />
            </>
          )}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent side={collapsed ? "right" : "top"} align="start" className="w-60">
        <DropdownMenuLabel className="font-normal">
          <span className="block truncate font-medium capitalize">{name || "Your account"}</span>
          <span className="block truncate text-xs text-gray-500">{user?.email}</span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => go(`${SETTINGS}/profile`)}>
          <UserRound /> Profile
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => go(SETTINGS)}>
          <Settings /> Settings
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={signOut} variant="destructive">
          <LogOut /> Log out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

// ---------- sidebar ----------

type TSidebarProps = {
  collapsed?: boolean;
  onToggle?: () => void;
  /** Inside the mobile drawer: every link also closes the drawer. */
  onNavigate?: () => void;
  className?: string;
};

export function KyraSidebar({ collapsed = false, onToggle, onNavigate, className }: TSidebarProps) {
  const { sections, active } = useNav();

  return (
    <nav
      aria-label="Main"
      data-collapsed={collapsed || undefined}
      className={cn(
        "flex h-full shrink-0 flex-col bg-[#0f172a] text-[#e2e8f0] transition-[width] duration-200",
        collapsed ? "w-[72px]" : "w-[264px]",
        className,
      )}
    >
      <div className={cn("flex items-center gap-2 px-4 pb-3 pt-4", collapsed && "flex-col px-3")}>
        <Logo collapsed={collapsed} />
        {onToggle && (
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                onClick={onToggle}
                aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
                className={cn("grid size-8 place-items-center rounded-lg text-[#94a3b8] outline-none hover:bg-white/5 hover:text-white focus-visible:ring-2 focus-visible:ring-[var(--ky-brand-400)]", !collapsed && "ml-auto")}
              >
                {collapsed ? <PanelLeftOpen className="size-[18px]" /> : <PanelLeftClose className="size-[18px]" />}
              </button>
            </TooltipTrigger>
            <TooltipContent side="right">{collapsed ? "Expand" : "Collapse"}</TooltipContent>
          </Tooltip>
        )}
      </div>

      <div className={cn("px-4 pb-2", collapsed && "flex justify-center px-3")}>
        <WorkspaceSwitcher collapsed={collapsed} onNavigate={onNavigate} />
      </div>

      <div className={cn("min-h-0 flex-1 overflow-y-auto px-3 pb-3 [scrollbar-color:#334155_transparent] [scrollbar-width:thin]", collapsed && "[scrollbar-width:none] [&::-webkit-scrollbar]:hidden")}>
        {sections.map((section) => (
          <div key={section.id} className="pt-4">
            {collapsed ? (
              <div className="mx-auto mb-1.5 h-px w-8 bg-[#334155]" aria-hidden />
            ) : (
              <p className="px-2.5 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#94a3b8]">{section.label}</p>
            )}
            <div className="space-y-1">
              {section.items.map((item) => (
                <NavRow key={item.id} item={item} collapsed={collapsed} activeItem={active?.item} activeChild={active?.child} onNavigate={onNavigate} />
              ))}
            </div>
          </div>
        ))}
      </div>

      <div className="space-y-1 border-t border-[#334155] px-3 pt-2">
        {FOOTER_NAV.map((item) => (
          <NavRow key={item.id} item={item} collapsed={collapsed} activeItem={active?.item} onNavigate={onNavigate} />
        ))}
      </div>

      <div className="space-y-2 px-3 pb-3 pt-2">
        {!collapsed && <PlanCard onNavigate={onNavigate} />}
        <UserMenu collapsed={collapsed} onNavigate={onNavigate} />
      </div>
    </nav>
  );
}
