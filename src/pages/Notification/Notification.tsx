import * as DialogPrimitive from "@radix-ui/react-dialog";
import { ArrowRight, BellRing, CheckCheck, MailOpen, RotateCw, WifiOff } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type Dispatch, type SetStateAction } from "react";
import { useNavigate } from "react-router-dom";

import { NOTIFICATION_SOCKET_EVENTS } from "@/constants/socketEvent.constatn";
import { useAuthStore } from "@/stores";
import { useSocketEvent } from "@/websocket/socket.hook";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { ToastMessageService } from "@/services";

import NotificationCard from "./components/NotificationCard";
import NotificationHeader from "./components/NotificationHeader";
import { useNotificationStore } from "./store/notification.store";
import { notificationSettingsService } from "./services/notification-settings.service";
import { MODULE_TABS, groupByDay, inferModule, notificationId, resolveEntity } from "./notification.utils";
import { planAlerts, useNotificationPrefs, usePopups } from "./alerts/notification-alerts";
import { playTone } from "./alerts/notification-sound";
import { useOpenNotification } from "./hooks/use-open-notification";

// Colours come from the --ky-* tokens, which switch with the theme on <html>. (The legacy
// dark override in kyra-dark-legacy.css only reaches *descendants* of a dialog, so a
// bg-white on the panel itself stayed white in dark mode.)
//
// Bell panel (Figma "N10 Notifications" · Bell panel 51:7777 / 51:7798): a 420×600 dropdown
// under the bell from 640px up, full screen on phones. It is portaled to <body>, so no page layout, sticky header or
// sidebar can clip it or sit on top of it.

const toast = new ToastMessageService();
const SETTINGS_PATH = "/dashboard/settings/notifications";
export const NOTIFICATIONS_PAGE_PATH = "/dashboard/notifications";

const Notification = ({ open, setOpen }: { open: boolean; setOpen: Dispatch<SetStateAction<boolean>> }) => {
  const user = useAuthStore((state) => state.user);
  const navigate = useNavigate();
  const {
    notifications,
    loadingNotifications,
    notificationsError,
    bellCount,
    fetchNotifications,
    prependNotification,
    markAsRead,
    markAllAsRead,
  } = useNotificationStore((state) => state);

  const panelRef = useRef<HTMLDivElement>(null);
  const [tab, setTab] = useState<string>("all");
  const [unreadOnly, setUnreadOnly] = useState(false);

  const organizationId = String((user as any)?.organization?.id || (user as any)?.organization?._id || "");
  const hasOrganization = Boolean(organizationId) && organizationId !== "undefined";

  useEffect(() => {
    if (hasOrganization) void fetchNotifications(organizationId);
  }, [hasOrganization, organizationId, fetchNotifications]);

  // A failed load is retried when the panel is opened again.
  useEffect(() => {
    if (open && notificationsError && hasOrganization) void fetchNotifications(organizationId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const userId = String((user as any)?.id || (user as any)?._id || "");
  const loadPrefs = useNotificationPrefs((state) => state.load);
  const pushPopup = usePopups((state) => state.push);
  const openRecord = useOpenNotification();

  // The user's pop-up / sound / browser choices, once per session.
  useEffect(() => {
    if (hasOrganization) void loadPrefs();
  }, [hasOrganization, loadPrefs]);

  useSocketEvent(
    NOTIFICATION_SOCKET_EVENTS?.NOTIFICATION?.NEW_NOTIFICATION,
    useCallback(
      (data) => {
        const notification = data?.notification || data;
        if (!notification) return;
        const { enabled, settings, loaded } = useNotificationPrefs.getState();
        if (!loaded) void loadPrefs();
        const plan = planAlerts(notification, {
          userId,
          enabled,
          settings,
          tabHidden: typeof document !== "undefined" && document.visibilityState === "hidden",
        });
        // Personal notifications for someone else are not shown here.
        if (!plan.show) return;
        prependNotification(notification);
        if (plan.popup) pushPopup(notification);
        if (plan.sound) playTone();
        if (plan.browser && typeof window !== "undefined" && "Notification" in window && window.Notification.permission === "granted") {
          const native = new window.Notification(notification.title || "New notification", {
            body: notification.description || notification.title,
            tag: String(notification.id || notification._id || ""),
            icon: "/favicon.png",
          });
          native.onclick = () => {
            window.focus();
            openRecord(notification);
            native.close();
          };
        }
      },
      [prependNotification, pushPopup, openRecord, loadPrefs, userId],
    ),
  );

  const unreadByTab = useMemo(() => {
    const counts: Record<string, number> = { all: 0 };
    for (const notification of notifications) {
      if (notification.isRead) continue;
      counts.all += 1;
      const module = inferModule(notification);
      counts[module] = (counts[module] || 0) + 1;
    }
    return counts;
  }, [notifications]);

  const groups = useMemo(() => {
    const visible = notifications.filter((notification) => {
      if (unreadOnly && notification.isRead) return false;
      return tab === "all" || inferModule(notification) === tab;
    });
    return groupByDay(visible);
  }, [notifications, tab, unreadOnly]);

  const muteNotification = async (notification: any) => {
    const { entityType, entityId } = resolveEntity(notification);
    if (!entityType || !entityId) {
      toast.error("This notification can't be muted");
      return;
    }
    try {
      await notificationSettingsService.muteEntity({
        entityType,
        entityId,
        until: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
        reason: "muted_from_sidebar",
      });
      toast.success("Muted for 24 hours");
    } catch (error: any) {
      toast.error(error?.message || "Couldn't mute this notification");
    }
  };

  const go = (path: string) => {
    setOpen(false);
    navigate(path);
  };

  const openNotification = (notification: any) => {
    if (openRecord(notification)) setOpen(false);
  };

  const showSkeleton = loadingNotifications && notifications.length === 0;
  const showError = !loadingNotifications && notificationsError && notifications.length === 0;

  const unreadInView = groups.some((group) => group.items.some((notification) => !notification.isRead));

  return (
    <DialogPrimitive.Root open={open} onOpenChange={setOpen}>
      <DialogPrimitive.Portal>
        {/* Clear on desktop (a dropdown under the bell); the panel is full screen on phones. */}
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-transparent" />
        <DialogPrimitive.Content
          data-kyra-notifications
          ref={panelRef}
          // Focus the panel, not its first button: a tooltip would open on focus and
          // swallow the first Escape.
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            panelRef.current?.focus();
          }}
          className="fixed inset-0 z-50 flex h-dvh w-full flex-col bg-[var(--ky-bg-surface)] outline-none data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:duration-150 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:slide-in-from-top-2 data-[state=open]:duration-200 sm:inset-auto sm:right-4 sm:top-[72px] sm:h-[min(600px,calc(100dvh-88px))] sm:w-[420px] sm:max-w-[calc(100vw-2rem)] sm:rounded-2xl sm:border sm:border-[var(--ky-border)] sm:shadow-[0_16px_48px_-12px_rgb(0_0_0/0.28)]"
        >
          <NotificationHeader unread={bellCount} onMarkAllRead={markAllAsRead} onOpenSettings={() => go(SETTINGS_PATH)} />

          {/* Tabs (Figma: plain labels); they scroll sideways instead of wrapping. */}
          <div role="tablist" aria-label="Filter notifications" className="flex gap-4 overflow-x-auto border-b border-[var(--ky-border)] px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {MODULE_TABS.map((item) => {
              const selected = tab === item.key;
              const count = unreadByTab[item.key] || 0;
              return (
                <button
                  key={item.key}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setTab(item.key)}
                  className={cn(
                    "relative flex h-9 shrink-0 items-center gap-1.5 text-[13px] font-medium outline-none transition-colors focus-visible:text-[var(--ky-text)] after:absolute after:inset-x-0 after:-bottom-px after:h-0.5 after:rounded-full",
                    selected
                      ? "text-[var(--ky-text)] after:bg-[var(--ky-brand-500)]"
                      : "text-[var(--ky-text-secondary)] after:bg-transparent hover:text-[var(--ky-text)]",
                  )}
                >
                  {item.label}
                  {count > 0 && (
                    <span className="min-w-[18px] rounded-full bg-[var(--ky-primary-subtle)] px-1 text-center text-[10px] font-semibold leading-4 text-[var(--ky-primary-text)]">
                      {count > 99 ? "99+" : count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <label className="flex cursor-pointer items-center justify-between gap-2 px-4 py-2.5 text-[13px] text-[var(--ky-text)]">
            <span className="inline-flex items-center gap-2">
              <MailOpen className="size-4 text-[var(--ky-text-secondary)]" aria-hidden />
              Unread only
            </span>
            <Switch checked={unreadOnly} onCheckedChange={setUnreadOnly} aria-label="Show unread only" className="data-[state=checked]:bg-[var(--ky-brand-solid)] data-[state=unchecked]:bg-[var(--ky-border-strong)]" />
          </label>

          <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain px-3 pb-3">
            {showSkeleton ? (
              <ul aria-label="Loading notifications" className="overflow-hidden rounded-xl border border-[var(--ky-border)]">
                {Array.from({ length: 5 }, (_, index) => (
                  <li key={index} className="flex gap-2.5 border-b border-[var(--ky-border)] px-3 py-3 last:border-b-0">
                    <span className="size-8 shrink-0 animate-pulse rounded-full bg-[var(--ky-bg-surface-sunken)]" />
                    <span className="flex-1 space-y-2 pt-1">
                      <span className="block h-3 w-3/4 animate-pulse rounded bg-[var(--ky-bg-surface-sunken)]" />
                      <span className="block h-3 w-1/2 animate-pulse rounded bg-[var(--ky-bg-surface-sunken)]" />
                    </span>
                  </li>
                ))}
              </ul>
            ) : showError ? (
              <div className="flex flex-col items-center px-6 py-14 text-center">
                <span className="grid size-11 place-items-center rounded-full bg-[var(--ky-danger-bg)] text-[var(--ky-danger)]">
                  <WifiOff className="size-5" />
                </span>
                <p className="mt-3 text-sm font-medium text-[var(--ky-text)]">Couldn't load notifications</p>
                <p className="mt-1 text-xs text-[var(--ky-text-secondary)]">Check your connection and try again.</p>
                <button
                  type="button"
                  onClick={() => hasOrganization && fetchNotifications(organizationId)}
                  className="mt-4 inline-flex h-8 items-center gap-2 rounded-lg border border-[var(--ky-border)] px-3 text-[13px] font-medium text-[var(--ky-text)] hover:bg-[var(--ky-bg-surface-sunken)]"
                >
                  <RotateCw className="size-4" /> Try again
                </button>
              </div>
            ) : groups.length === 0 ? (
              // Figma 51:7819
              <div className="flex flex-col items-center px-6 py-14 text-center">
                <span className="grid size-11 place-items-center rounded-full bg-[var(--ky-primary-subtle)] text-[var(--ky-primary-text)]">
                  <BellRing className="size-5" />
                </span>
                <p className="mt-3 text-sm font-medium text-[var(--ky-text)]">You're all caught up</p>
                <p className="mt-1 max-w-64 text-xs text-[var(--ky-text-secondary)]">
                  {notifications.length === 0 ? "New updates will appear here." : "Nothing matches this filter."}
                </p>
              </div>
            ) : (
              <>
                {groups.map((group) => (
                  <section key={group.label} aria-label={group.label} className="overflow-hidden rounded-xl border border-[var(--ky-border)]">
                    <h3 className="border-b border-[var(--ky-border)] px-3 py-2.5 text-sm font-semibold text-[var(--ky-text)]">{group.label}</h3>
                    <ul className="divide-y divide-[var(--ky-border)]">
                      {group.items.map((notification) => (
                        <NotificationCard
                          key={notificationId(notification)}
                          data={notification}
                          onOpen={() => openNotification(notification)}
                          onMarkRead={() => markAsRead(notificationId(notification))}
                          onMute={() => void muteNotification(notification)}
                        />
                      ))}
                    </ul>
                  </section>
                ))}
                {!unreadInView && (
                  <p className="flex items-center gap-1.5 px-1 pt-1 text-xs text-[var(--ky-text-secondary)]">
                    <CheckCheck className="size-3.5" aria-hidden /> You're all caught up in this view.
                  </p>
                )}
              </>
            )}
          </div>

          {/* Design spec 11B · 4: footer link to the full page. */}
          <div className="border-t border-[var(--ky-border)] p-2">
            <button
              type="button"
              onClick={() => go(NOTIFICATIONS_PAGE_PATH)}
              className="flex h-9 w-full items-center justify-center gap-1.5 rounded-lg text-[13px] font-medium text-[var(--ky-primary-text)] outline-none hover:bg-[var(--ky-primary-subtle)] focus-visible:ring-2 focus-visible:ring-[var(--ky-brand-400)]"
            >
              View all notifications <ArrowRight className="size-4" />
            </button>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
};

export default Notification;
