import { AlertTriangle, CheckCircle2, Info, X, XCircle } from "lucide-react";
import React, { useEffect, useRef } from "react";

import { KyraButton } from "@/components/kyra";
import { cn } from "@/lib/utils";
import { useAlertStore } from "@/stores/alert.store";

/**
 * The app-wide alert / confirm popup behind `alertManager.show(...)`. Kyra tokens (Light and
 * Dark), above the top bar, Esc or the backdrop cancels. A "warning" is a confirm of something
 * that can't be undone, so its button is red and focus starts on Cancel.
 */

const TONES = {
  warning: "bg-ky-warning-bg text-ky-warning",
  success: "bg-ky-success-bg text-ky-success",
  error: "bg-ky-danger-bg text-ky-danger",
  info: "bg-ky-info-bg text-ky-info",
} as const;

const ICONS = {
  warning: AlertTriangle,
  success: CheckCircle2,
  error: XCircle,
  info: Info,
} as const;

export const AlertDialog: React.FC = () => {
  const { isOpen, title, message, confirmText, cancelText, type, autoClose, onConfirm, onCancel, closeAlert } = useAlertStore();
  const tone = type ?? "info";
  const Icon = ICONS[tone];
  const cancelRef = useRef<HTMLButtonElement>(null);
  const confirmRef = useRef<HTMLButtonElement>(null);

  const cancel = () => {
    onCancel?.();
    closeAlert();
  };
  const confirm = () => {
    onConfirm?.();
    closeAlert();
  };

  // While open: page doesn't scroll, focus moves in (and back after), Esc cancels.
  useEffect(() => {
    if (!isOpen) return;
    const before = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const id = window.setTimeout(() => (tone === "warning" && cancelRef.current ? cancelRef.current : confirmRef.current)?.focus(), 30);
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        const { onCancel: latestCancel, closeAlert: close } = useAlertStore.getState();
        latestCancel?.();
        close();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => {
      window.clearTimeout(id);
      window.removeEventListener("keydown", onKey, true);
      document.body.style.overflow = overflow;
      before?.focus?.();
    };
  }, [isOpen, tone]);

  useEffect(() => {
    if (isOpen && autoClose) {
      const timer = setTimeout(closeAlert, 3000);
      return () => clearTimeout(timer);
    }
  }, [isOpen, autoClose, closeAlert]);

  return (
    <div className={cn("fixed inset-0 z-[70] flex items-center justify-center p-4 transition-opacity duration-200", isOpen ? "opacity-100" : "pointer-events-none opacity-0")} aria-hidden={!isOpen}>
      <div className="absolute inset-0 bg-black/50 backdrop-blur-[2px]" onClick={cancel} />

      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="kyra-alert-title"
        aria-describedby={message ? "kyra-alert-message" : undefined}
        className={cn(
          "relative w-full max-w-md rounded-xl border border-ky-border bg-ky-bg-surface text-ky-text shadow-[var(--ky-shadow-xl)] transition-transform duration-200",
          isOpen ? "scale-100" : "scale-95",
        )}
      >
        <div className="flex items-start gap-3 p-5 pr-12">
          <span className={cn("grid size-10 shrink-0 place-items-center rounded-xl", TONES[tone])}>
            <Icon className="size-5" aria-hidden />
          </span>
          <div className="min-w-0 pt-0.5">
            <h2 id="kyra-alert-title" className="text-base font-semibold leading-6 text-ky-text">
              {title}
            </h2>
            {message && (
              <p id="kyra-alert-message" className="mt-1 whitespace-pre-line text-sm leading-5 text-ky-text-secondary">
                {message}
              </p>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={cancel}
          tabIndex={isOpen ? 0 : -1}
          aria-label="Close"
          className="absolute right-3 top-3 grid size-8 place-items-center rounded-lg text-ky-text-secondary outline-none transition-colors hover:bg-ky-bg-surface-sunken hover:text-ky-text focus-visible:ring-[3px] focus-visible:ring-ky-ring"
        >
          <X className="size-4" aria-hidden />
        </button>

        <div className="flex flex-col-reverse gap-2 border-t border-ky-border px-5 py-3 sm:flex-row sm:justify-end">
          {cancelText && (
            <KyraButton ref={cancelRef} variant="secondary" onClick={cancel} tabIndex={isOpen ? 0 : -1}>
              {cancelText}
            </KyraButton>
          )}
          <KyraButton ref={confirmRef} variant={tone === "warning" ? "danger-solid" : "primary"} onClick={confirm} tabIndex={isOpen ? 0 : -1}>
            {confirmText || "OK"}
          </KyraButton>
        </div>
      </div>
    </div>
  );
};
