import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  KyraSubnavPanel,
  KyraSubnavTabs,
  type SubnavGroup,
} from "@/components/shell/kyra-subnav";
import {
  Bell,
  CheckCheck,
  Inbox,
  LayoutGrid,
  Loader2,
  Mail,
  MailOpen,
  Megaphone,
  MessageCircle,
  RotateCw,
  Search,
  Settings,
  ShieldAlert,
  UserPlus,
  WifiOff,
  X,
  type LucideIcon,
} from "lucide-react";

import { useAuthStore } from "@/stores";
import { ToastMessageService } from "@/services";

import NotificationCard from "./components/NotificationCard";
import { NotificationService } from "./services/notification.service";
import { notificationSettingsService } from "./services/notification-settings.service";
import { useNotificationStore } from "./store/notification.store";
import {
  groupByDay,
  notificationId,
  resolveEntity,
} from "./notification.utils";
import { useOpenNotification } from "./hooks/use-open-notification";
import type { TNotification } from "./types/notification.type";

// Notifications page (design spec 11B · 5): every notification, not just the latest 100
// in the bell. Categories sit in a panel docked beside the main sidebar, like Settings
// (foldable, folds to an icon rail; tabs on phones), with unread counts. Search, Today /
// Earlier, "Load more". Filters live in the URL so Back returns to the same view.

const service = new NotificationService();
const toast = new ToastMessageService();
const PAGE_SIZE = 20;

type Category = {
  key: string;
  label: string;
  icon: LucideIcon;
  module?: string;
  unread?: boolean;
};

const CATEGORIES: Category[] = [
  { key: "all", label: "All", icon: Inbox },
  { key: "unread", label: "Unread", icon: MailOpen, unread: true },
  { key: "leads", label: "Leads", icon: UserPlus, module: "leads" },
  {
    key: "conversations",
    label: "Chats",
    icon: MessageCircle,
    module: "conversations",
  },
  { key: "email", label: "Email", icon: Mail, module: "email" },
  {
    key: "campaigns",
    label: "Campaigns",
    icon: Megaphone,
    module: "campaigns",
  },
  { key: "system", label: "System", icon: ShieldAlert, module: "system" },
];

export function NotificationsPage() {
  const user = useAuthStore((state) => state.user);
  const organizationId = String(
    (user as any)?.organization?.id || (user as any)?.organization?._id || "",
  );
  const markReadInStore = useNotificationStore((state) => state.markAsRead);
  const markAllInStore = useNotificationStore((state) => state.markAllAsRead);
  const open = useOpenNotification();

  const [params, setParams] = useSearchParams();
  const categoryKey = CATEGORIES.some((c) => c.key === params.get("category"))
    ? String(params.get("category"))
    : "all";
  const category = CATEGORIES.find((c) => c.key === categoryKey)!;
  const q = params.get("q") ?? "";

  const [search, setSearch] = useState(q);
  const [items, setItems] = useState<TNotification[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [total, setTotal] = useState(0);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [unreadTotal, setUnreadTotal] = useState(0);
  const [status, setStatus] = useState<"loading" | "ready" | "error">(
    "loading",
  );
  const [loadingMore, setLoadingMore] = useState(false);
  const request = useRef(0);

  const setFilter = (next: Record<string, string | null>) => {
    const copy = new URLSearchParams(params);
    for (const [key, value] of Object.entries(next)) {
      if (value) copy.set(key, value);
      else copy.delete(key);
    }
    setParams(copy, { replace: true });
  };

  // Search waits for a pause in typing.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (search.trim() !== q) setFilter({ q: search.trim() || null });
    }, 300);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  const load = useCallback(
    async (nextPage: number) => {
      if (!organizationId || organizationId === "undefined") return;
      const id = ++request.current;
      if (nextPage === 1) setStatus("loading");
      else setLoadingMore(true);
      try {
        const result = await service.getPage(organizationId, {
          page: nextPage,
          limit: PAGE_SIZE,
          module: category.module,
          unread: category.unread,
          q: q || undefined,
        });
        if (id !== request.current) return; // a newer filter won
        setItems((current) =>
          nextPage === 1 ? result.docs : [...current, ...result.docs],
        );
        setPage(nextPage);
        setHasMore(result.hasMore);
        setTotal(result.total);
        setCounts(result.unreadByModule);
        setUnreadTotal(result.unreadCount);
        setStatus("ready");
      } catch {
        if (id !== request.current) return;
        if (nextPage === 1) setStatus("error");
        else toast.error("Couldn't load more notifications");
      } finally {
        if (id === request.current) setLoadingMore(false);
      }
    },
    [organizationId, category.module, category.unread, q],
  );

  useEffect(() => {
    void load(1);
  }, [load]);

  const markRead = (notification: TNotification) => {
    const id = notificationId(notification);
    if (notification.isRead) return;
    markReadInStore(id);
    setItems((current) =>
      current.map((item) =>
        notificationId(item) === id ? { ...item, isRead: true } : item,
      ),
    );
    setUnreadTotal((value) => Math.max(0, value - 1));
  };

  const markAll = () => {
    markAllInStore();
    setItems((current) => current.map((item) => ({ ...item, isRead: true })));
    setCounts({});
    setUnreadTotal(0);
    if (category.unread) void load(1);
  };

  const mute = async (notification: TNotification) => {
    const { entityType, entityId } = resolveEntity(notification);
    if (!entityType || !entityId)
      return toast.error("This notification can't be muted");
    try {
      await notificationSettingsService.muteEntity({
        entityType,
        entityId,
        until: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
        reason: "muted_from_page",
      });
      toast.success("Muted for 24 hours");
    } catch (error: any) {
      toast.error(error?.message || "Couldn't mute this notification");
    }
  };

  const linkTo = (key: string) => {
    const next = new URLSearchParams();
    if (key !== "all") next.set("category", key);
    if (q) next.set("q", q);
    const query = next.toString();
    return `/dashboard/notifications${query ? `?${query}` : ""}`;
  };
  const toLink = (item: Category) => ({
    id: item.key,
    label: item.label,
    icon: item.icon,
    to: linkTo(item.key),
    count: countFor(item),
  });
  const countFor = (item: Category) =>
    item.unread || item.key === "all"
      ? unreadTotal
      : counts[item.module || ""] || 0;
  const navGroups: SubnavGroup[] = [
    {
      id: "inbox",
      label: "Inbox",
      icon: Inbox,
      links: CATEGORIES.filter((item) => !item.module).map(toLink),
    },
    {
      id: "categories",
      label: "Categories",
      icon: LayoutGrid,
      links: CATEGORIES.filter((item) => item.module).map(toLink),
    },
  ];
  const groups = groupByDay(items);
  const filtered = Boolean(q) || categoryKey !== "all";

  return (
    <div className="flex min-h-full bg-gray-50">
      <KyraSubnavPanel
        label="Notification categories"
        title="Notifications"
        subtitle="Inbox and categories"
        groups={navGroups}
        activeId={categoryKey}
        storageKey="kyra.notifications"
      />
      <div className="min-w-0 flex-1 px-4 py-5 sm:px-6 lg:px-7">
        <KyraSubnavTabs
          label="Notification category tabs"
          groups={navGroups}
          activeId={categoryKey}
        />
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-medium uppercase tracking-wider text-[var(--ky-primary-text)]">
              Workspace / Notifications
            </p>
            <h1 className="mt-1 text-xl font-semibold leading-7 text-gray-900">
              Notifications
            </h1>
            <p className="mt-1 text-sm text-gray-500">
              Everything that happened in your workspace, newest first.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={markAll}
              disabled={unreadTotal === 0}
              className="inline-flex h-9 items-center gap-2 rounded-lg border border-gray-200 bg-white px-3 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <CheckCheck className="size-4" /> Mark all read
            </button>
            <Link
              to="/dashboard/settings/notifications"
              className="inline-flex h-9 items-center gap-2 rounded-lg border border-gray-200 bg-white px-3 text-sm font-medium text-gray-700 hover:bg-gray-50"
            >
              <Settings className="size-4" />{" "}
              <span className="hidden sm:inline">Settings</span>
            </Link>
          </div>
        </header>

        <div className="mt-6">
          <section
            aria-label={`${category.label} notifications`}
            className="min-w-0"
          >
            <div className="flex flex-wrap items-center gap-2">
              <label className="relative min-w-0 flex-1 sm:max-w-sm">
                <span className="sr-only">Search notifications</span>
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-gray-400" />
                <input
                  type="search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search notifications"
                  maxLength={100}
                  className="h-9 w-full rounded-lg border border-gray-200 bg-white pl-9 pr-8 text-sm text-gray-900 outline-none placeholder:text-gray-400 focus:border-[var(--ky-brand-400)] focus:ring-2 focus:ring-[var(--ky-brand-100)] [&::-webkit-search-cancel-button]:hidden"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch("")}
                    aria-label="Clear search"
                    className="absolute right-2 top-1/2 grid size-6 -translate-y-1/2 place-items-center rounded text-gray-400 hover:text-gray-700"
                  >
                    <X className="size-4" />
                  </button>
                )}
              </label>
              {status === "ready" && (
                <p className="text-xs text-gray-500">
                  {total.toLocaleString()} notification{total === 1 ? "" : "s"}
                </p>
              )}
            </div>

            <div className="mt-4 space-y-4">
              {status === "loading" ? (
                <ul
                  aria-label="Loading notifications"
                  className="overflow-hidden rounded-xl border border-gray-200 bg-white"
                >
                  {Array.from({ length: 6 }, (_, index) => (
                    <li
                      key={index}
                      className="flex gap-3 border-b border-gray-200 px-4 py-3.5 last:border-b-0"
                    >
                      <span className="size-8 shrink-0 animate-pulse rounded-full bg-gray-100" />
                      <span className="flex-1 space-y-2 pt-1">
                        <span className="block h-3 w-2/3 animate-pulse rounded bg-gray-100" />
                        <span className="block h-3 w-1/3 animate-pulse rounded bg-gray-100" />
                      </span>
                    </li>
                  ))}
                </ul>
              ) : status === "error" ? (
                <div className="flex flex-col items-center rounded-xl border border-gray-200 bg-white px-6 py-14 text-center">
                  <span className="grid size-11 place-items-center rounded-full bg-[var(--ky-danger-bg)] text-[var(--ky-danger)]">
                    <WifiOff className="size-5" />
                  </span>
                  <p className="mt-3 text-sm font-medium text-gray-900">
                    Couldn't load notifications
                  </p>
                  <p className="mt-1 text-xs text-gray-500">
                    Check your connection and try again.
                  </p>
                  <button
                    type="button"
                    onClick={() => void load(1)}
                    className="mt-4 inline-flex h-8 items-center gap-2 rounded-lg border border-gray-200 px-3 text-[13px] font-medium text-gray-700 hover:bg-gray-50"
                  >
                    <RotateCw className="size-4" /> Try again
                  </button>
                </div>
              ) : items.length === 0 ? (
                <div className="flex flex-col items-center rounded-xl border border-dashed border-gray-200 bg-white px-6 py-14 text-center">
                  <span className="grid size-11 place-items-center rounded-full bg-[var(--ky-primary-subtle)] text-[var(--ky-primary-text)]">
                    <Bell className="size-5" />
                  </span>
                  <p className="mt-3 text-sm font-medium text-gray-900">
                    {filtered ? "Nothing here" : "You're all caught up"}
                  </p>
                  <p className="mt-1 text-xs text-gray-500">
                    {filtered
                      ? "No notifications match this view."
                      : "New updates will appear here."}
                  </p>
                  {filtered && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearch("");
                        setParams(new URLSearchParams(), { replace: true });
                      }}
                      className="mt-4 text-[13px] font-medium text-[var(--ky-primary-text)] hover:underline"
                    >
                      Show all notifications
                    </button>
                  )}
                </div>
              ) : (
                <>
                  {groups.map((group) => (
                    <section
                      key={group.label}
                      aria-label={group.label}
                      className="overflow-hidden rounded-xl border border-gray-200 bg-white"
                    >
                      <h2 className="border-b border-gray-200 px-5 py-3 text-sm font-semibold text-gray-900">
                        {group.label}
                      </h2>
                      <ul className="divide-y divide-gray-200">
                        {group.items.map((notification) => (
                          <NotificationCard
                            key={notificationId(notification)}
                            data={notification}
                            onOpen={() => {
                              markRead(notification);
                              open(notification);
                            }}
                            onMarkRead={() => markRead(notification)}
                            onMute={() => void mute(notification)}
                          roomy
                          />
                        ))}
                      </ul>
                    </section>
                  ))}
                  {hasMore && (
                    <button
                      type="button"
                      onClick={() => void load(page + 1)}
                      disabled={loadingMore}
                      className="mx-auto flex h-9 items-center gap-2 rounded-lg border border-gray-200 bg-white px-4 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-60"
                    >
                      {loadingMore && (
                        <Loader2 className="size-4 animate-spin" />
                      )}{" "}
                      Load more
                    </button>
                  )}
                </>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

export default NotificationsPage;
