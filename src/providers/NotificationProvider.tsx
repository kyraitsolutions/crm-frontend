import { BellRing, X } from "lucide-react";
import { createContext, useEffect, useId, useState } from "react";

import { KyraButton } from "@/components/kyra";
import { COOKIES_STORAGE } from "@/constants";
import { cn } from "@/lib/utils";
import { CookieUtils } from "@/utils/cookie-storage.utils";

type Props = {
  children: React.ReactNode;
};

export const NotificationContext = createContext({});

export const NOTIFICATION_PROMPT_SEEN = "notification_prompt_seen";

/**
 * Asks once, on the dashboard, to turn on browser notifications. A small card in the bottom-right
 * corner (toasts use the bottom-left), above the page and the top bar, that doesn't block the
 * page. Never on sign-in or workspace setup.
 */
const NotificationProvider = ({ children }: Props) => {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const titleId = useId();

  useEffect(() => {
    if (!("Notification" in window)) return;
    if (Notification.permission !== "default" || localStorage.getItem(NOTIFICATION_PROMPT_SEEN)) return;

    // This provider sits outside the router: wait for the sign-in cookie and for the dashboard
    // shell to be on screen (after Google sign-in the URL reads /dashboard while onboarding loads).
    const ready = () => !!CookieUtils.getItem(COOKIES_STORAGE.auth_token) && !!document.querySelector("[data-kyra-app-shell]");

    let timeoutId: ReturnType<typeof setTimeout> | undefined;
    const showWhenReady = () => {
      if (!ready()) return false;
      timeoutId = setTimeout(() => setOpen(true), 1200);
      return true;
    };

    let pollId: ReturnType<typeof setInterval> | undefined;
    if (!showWhenReady()) {
      pollId = setInterval(() => {
        if (showWhenReady()) clearInterval(pollId);
      }, 2000);
    }
    return () => {
      if (pollId) clearInterval(pollId);
      if (timeoutId) clearTimeout(timeoutId);
    };
  }, []);

  const close = () => {
    localStorage.setItem(NOTIFICATION_PROMPT_SEEN, "true");
    setOpen(false);
  };

  const enable = async () => {
    setLoading(true);
    try {
      const permission = await Notification.requestPermission();
      if (permission === "default") return; // the browser's own prompt was dismissed: ask again later
      localStorage.setItem("notification_permission", permission);
      close();
      if (permission === "granted") {
        new Notification("Notifications are on", { body: "You'll get alerts for new messages and activity.", icon: "/favicon.ico" });
      }
    } catch {
      close();
    } finally {
      setLoading(false);
    }
  };

  // Esc dismisses it like any other popup.
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      {children}

      <div
        role="dialog"
        aria-modal="false"
        aria-labelledby={titleId}
        aria-hidden={!open}
        className={cn(
          "fixed bottom-4 right-4 z-[60] w-[min(400px,calc(100vw-2rem))] rounded-2xl border border-ky-border bg-ky-bg-surface-raised text-ky-text shadow-[var(--ky-shadow-xl)] transition-all duration-300 ease-out max-sm:bottom-3 max-sm:right-3",
          open ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-4 opacity-0",
        )}
      >
        <div className="flex items-start gap-3 p-4 pr-11">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-ky-primary-subtle text-ky-primary-text">
            <BellRing className="size-5" aria-hidden />
          </span>
          <div className="min-w-0">
            <h2 id={titleId} className="text-sm font-semibold text-ky-text">
              Turn on notifications?
            </h2>
            <p className="mt-1 text-sm leading-5 text-ky-text-secondary">Get an alert for new messages, leads and important activity, even when this tab isn't open.</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <KyraButton size="sm" onClick={() => void enable()} loading={loading} loadingText="Waiting…" tabIndex={open ? 0 : -1}>
                Turn on
              </KyraButton>
              <KyraButton size="sm" variant="ghost" onClick={close} tabIndex={open ? 0 : -1}>
                Not now
              </KyraButton>
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={close}
          tabIndex={open ? 0 : -1}
          aria-label="Close"
          className="absolute right-3 top-3 grid size-7 place-items-center rounded-lg text-ky-text-secondary outline-none transition-colors hover:bg-ky-bg-surface-sunken hover:text-ky-text focus-visible:ring-[3px] focus-visible:ring-ky-ring"
        >
          <X className="size-4" aria-hidden />
        </button>
      </div>
    </>
  );
};

export default NotificationProvider;
