import { useEffect, useRef, useState } from "react";
import { ArrowRight, X } from "lucide-react";

import { cn } from "@/lib/utils";

import { MAX_VISIBLE_POPUPS, usePopups, type Popup } from "../alerts/notification-alerts";
import { moduleLook, notificationTime } from "../notification.utils";
import { useOpenNotification } from "../hooks/use-open-notification";

// Real-time pop-up cards (design spec 11B · 2): top-right under the top bar on desktop
// (360px), a full-width banner under the app bar on phones. At most 3 show; the rest
// collapse into "+N more". Normal cards close after 6 s (paused while hovered or
// focused); critical ones stay until closed.

const AUTO_CLOSE_MS = 6000;

function PopupCard({ popup }: { popup: Popup }) {
  const dismiss = usePopups((state) => state.dismiss);
  const open = useOpenNotification();
  const { notification } = popup;
  const look = moduleLook(notification);
  const Icon = look.icon;
  const critical = (notification as { priority?: string }).priority === "critical";

  const [paused, setPaused] = useState(false);
  const remaining = useRef(AUTO_CLOSE_MS);
  const startedAt = useRef(Date.now());

  useEffect(() => {
    if (critical || paused) return;
    startedAt.current = Date.now();
    const timer = window.setTimeout(() => dismiss(popup.id), remaining.current);
    return () => {
      window.clearTimeout(timer);
      remaining.current = Math.max(0, remaining.current - (Date.now() - startedAt.current));
    };
  }, [critical, paused, dismiss, popup.id]);

  const time = notificationTime(notification.createdAt) || "just now";

  return (
    <li
      role="status"
      aria-live={critical ? "assertive" : "polite"}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      className="pointer-events-auto relative overflow-hidden rounded-xl border border-[var(--ky-border)] bg-[var(--ky-bg-surface-raised)] shadow-[0_12px_32px_-8px_rgb(0_0_0/0.25)] animate-in fade-in-0 slide-in-from-top-2 duration-300"
    >
      {/* Priority stripe */}
      <span aria-hidden className={cn("absolute inset-y-0 left-0 w-[3px]", critical ? "bg-[var(--ky-danger)]" : "bg-[var(--ky-brand-500)]")} />

      <div className="flex items-start gap-3 py-3 pl-4 pr-2">
        <span className={cn("mt-0.5 grid size-8 shrink-0 place-items-center rounded-full", look.chip)} aria-hidden>
          <Icon className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="line-clamp-1 text-[13px] font-semibold text-[var(--ky-text)]">{notification.title || look.label}</p>
          {notification.description && (
            <p className="mt-0.5 line-clamp-2 text-xs leading-[18px] text-[var(--ky-text-secondary)]">{notification.description}</p>
          )}
          <div className="mt-2 flex items-center justify-between gap-2">
            <span className="text-[11px] text-[var(--ky-text-secondary)]">
              {look.label} · {time}
            </span>
            <button
              type="button"
              onClick={() => {
                open(notification);
                dismiss(popup.id);
              }}
              className="inline-flex h-7 items-center gap-1 rounded-md px-2 text-xs font-medium text-[var(--ky-primary-text)] outline-none hover:bg-[var(--ky-primary-subtle)] focus-visible:ring-2 focus-visible:ring-[var(--ky-brand-400)]"
            >
              Open <ArrowRight className="size-3.5" />
            </button>
          </div>
        </div>
        <button
          type="button"
          onClick={() => dismiss(popup.id)}
          aria-label="Dismiss notification"
          className="grid size-7 shrink-0 place-items-center rounded-md text-[var(--ky-text-secondary)] outline-none hover:bg-[var(--ky-bg-surface-sunken)] hover:text-[var(--ky-text)] focus-visible:ring-2 focus-visible:ring-[var(--ky-brand-400)]"
        >
          <X className="size-4" />
        </button>
      </div>

      {/* Time left before it closes */}
      {!critical && (
        <span
          aria-hidden
          className="absolute bottom-0 left-0 h-0.5 w-full origin-left bg-[var(--ky-brand-500)]/50"
          style={{
            animation: `kyra-popup-countdown ${AUTO_CLOSE_MS}ms linear forwards`,
            animationPlayState: paused ? "paused" : "running",
          }}
        />
      )}
    </li>
  );
}

export function NotificationPopups() {
  const popups = usePopups((state) => state.popups);
  const clear = usePopups((state) => state.clear);
  if (popups.length === 0) return null;
  const visible = popups.slice(0, MAX_VISIBLE_POPUPS);
  const hidden = popups.length - visible.length;

  return (
    <section
      aria-label="New notifications"
      className="pointer-events-none fixed inset-x-2 top-[68px] z-[55] flex flex-col gap-2 sm:inset-x-auto sm:right-4 sm:top-[72px] sm:w-[360px]"
    >
      <style>{"@keyframes kyra-popup-countdown{from{transform:scaleX(1)}to{transform:scaleX(0)}}"}</style>
      <ul className="flex flex-col gap-2">
        {visible.map((popup) => (
          <PopupCard key={popup.id} popup={popup} />
        ))}
      </ul>
      {hidden > 0 && (
        <button
          type="button"
          onClick={clear}
          className="pointer-events-auto self-end rounded-full border border-[var(--ky-border)] bg-[var(--ky-bg-surface-raised)] px-3 py-1 text-xs font-medium text-[var(--ky-text-secondary)] shadow-sm hover:text-[var(--ky-text)]"
        >
          +{hidden} more notification{hidden === 1 ? "" : "s"} · Dismiss all
        </button>
      )}
    </section>
  );
}

export default NotificationPopups;
