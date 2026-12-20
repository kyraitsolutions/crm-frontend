import { AlertTriangle, ChevronLeft, ChevronRight, RefreshCw } from "lucide-react";
import { useState, type ReactNode } from "react";
import { FaFacebook } from "react-icons/fa";

import { KyraButton } from "@/components/kyra/kyra-button";
import { KyraCombobox } from "@/components/kyra/kyra-combobox";
import { cn } from "@/lib/utils";
import { hasPermission } from "@/rbac";
import { ToastMessageService } from "@/services";
import { useAuthStore } from "@/stores";
import { useAccountAccessStore } from "@/stores/account-access.store";
import { useIntegrationStore } from "@/stores/integration.store";
import type { ApiError } from "@/types";
import { WA_BUTTON, WA_CARD } from "@/pages/Channels/whatsapp/settings/WhatsAppPageHeader";

import { metaService } from "../services/meta.service";
import { useActiveFacebookPage } from "../utils/pages";
import { FACEBOOK_MANAGE } from "./facebook-settings-nav";

// Small pieces shared by the Settings › Facebook pages (same look as Settings › WhatsApp).

export const MUTED = "text-[var(--ky-text-secondary)]";
const toast = new ToastMessageService();

export const useCanManageFacebook = () => hasPermission(useAccountAccessStore((state) => state.permissions) ?? [], FACEBOOK_MANAGE);

/** Round Page picture, or the Facebook mark when the Page has none. */
export function PageAvatar({ src, name, size = "md" }: { src?: string | null; name: string; size?: "sm" | "md" | "lg" }) {
  const box = size === "lg" ? "size-12" : size === "sm" ? "size-8" : "size-10";
  const [broken, setBroken] = useState(false);
  if (src && !broken) {
    return <img src={src} alt="" onError={() => setBroken(true)} className={cn(box, "shrink-0 rounded-full object-cover ring-1 ring-[var(--ky-border)]")} />;
  }
  return (
    <span className={cn(box, "grid shrink-0 place-items-center rounded-full bg-[#1877F2]/10 text-[#1877F2]")} aria-hidden title={name}>
      <FaFacebook className={size === "lg" ? "size-6" : "size-4"} />
    </span>
  );
}

/**
 * Which Page the Page-level screens show (posts, forms, leads, insights). Only shown when more than
 * one Page is connected; switching needs the edit permission (it changes the workspace's active Page).
 */
export function FacebookPageSwitcher() {
  const accountId = useAuthStore((state) => state.accountId);
  const getIntegration = useIntegrationStore((state) => state.getIntegration);
  const { pages, activePageId } = useActiveFacebookPage();
  const canManage = useCanManageFacebook();
  const [switching, setSwitching] = useState(false);

  if (pages.length <= 1) return null;

  const onChange = async (pageId: string) => {
    if (!accountId || pageId === activePageId) return;
    setSwitching(true);
    try {
      await metaService.setActivePage(String(accountId), pageId);
      await getIntegration("facebook", String(accountId));
      toast.success(`Showing ${pages.find((page) => page.id === pageId)?.name ?? "the Page"}`);
    } catch (error) {
      toast.error((error as ApiError)?.message || "Couldn't switch the Page. Try again.");
    } finally {
      setSwitching(false);
    }
  };

  return (
    <KyraCombobox
      aria-label="Facebook Page"
      value={activePageId ?? ""}
      onValueChange={(value) => void onChange(value)}
      disabled={switching || !canManage}
      title={canManage ? undefined : "Ask an admin to switch the Page"}
      searchable={pages.length > 6}
      className="h-9 w-56 max-w-full"
      options={pages.map((page) => ({ value: page.id, label: page.name, leading: <PageAvatar src={page.picture} name={page.name} size="sm" /> }))}
    />
  );
}

export function RefreshButton({ onClick, loading, label = "Refresh" }: { onClick: () => void; loading?: boolean; label?: string }) {
  return (
    <button type="button" onClick={onClick} disabled={loading} className={WA_BUTTON}>
      <RefreshCw className={cn("size-4", loading && "animate-spin")} aria-hidden /> {label}
    </button>
  );
}

/** Meta answered, but left something out (a missing permission): say what, keep the page. */
export function FacebookNotice({ children, tone = "warning" }: { children: ReactNode; tone?: "warning" | "danger" }) {
  return (
    <p
      role="status"
      className={cn(
        "flex items-start gap-2 rounded-xl border border-[var(--ky-border)] bg-[var(--ky-warning-bg)] px-4 py-3 text-sm",
        tone === "danger" ? "text-[var(--ky-danger)]" : "text-[var(--ky-warning)]",
      )}
    >
      <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
      <span>{children}</span>
    </p>
  );
}

/** Loading failed: message and Try again, inside a card. */
export function FacebookError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className={cn(WA_CARD, "flex flex-col items-center gap-3 px-6 py-12 text-center")} role="alert">
      <AlertTriangle className="size-6 text-[var(--ky-warning)]" aria-hidden />
      <p className="text-sm font-medium text-[var(--ky-text)]">{message}</p>
      <button type="button" onClick={onRetry} className={WA_BUTTON}>
        <RefreshCw className="size-4" aria-hidden /> Try again
      </button>
    </div>
  );
}

export function Pager({ page, totalPages, loading, onPageChange, label }: { page: number; totalPages: number; loading?: boolean; onPageChange: (page: number) => void; label: string }) {
  if (totalPages <= 1) return null;
  return (
    <nav aria-label={label} className="flex items-center justify-end gap-2">
      <span className={cn("mr-2 text-[13px] tabular-nums", MUTED)}>
        Page {page} of {totalPages}
      </span>
      <KyraButton variant="secondary" size="sm" disabled={page <= 1 || loading} onClick={() => onPageChange(page - 1)}>
        <ChevronLeft className="size-4" aria-hidden /> Previous
      </KyraButton>
      <KyraButton variant="secondary" size="sm" disabled={page >= totalPages || loading} onClick={() => onPageChange(page + 1)}>
        Next <ChevronRight className="size-4" aria-hidden />
      </KyraButton>
    </nav>
  );
}

export const formatNumber = (value?: number | string | null) => {
  if (value == null || value === "") return "—";
  const n = typeof value === "number" ? value : Number(value);
  return Number.isNaN(n) ? String(value) : new Intl.NumberFormat().format(n);
};

/** "20 Dec 2026" (or "20 Dec 2026, 4:05 pm" with time). */
export const formatDate = (value?: string | null, withTime = false) => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString(undefined, { day: "numeric", month: "short", year: "numeric", ...(withTime ? { hour: "numeric", minute: "2-digit" } : {}) });
};

/** Meta's form statuses (ACTIVE, ARCHIVED, DELETED, DRAFT) as a small pill. */
export function FormStatus({ status }: { status: string | null }) {
  const value = String(status ?? "").toUpperCase();
  const active = value === "ACTIVE";
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-medium",
        active ? "bg-[var(--ky-success-bg)] text-[var(--ky-success)]" : "bg-[var(--ky-bg-surface-sunken)] text-[var(--ky-text-secondary)]",
      )}
    >
      <span className="size-1.5 rounded-full bg-current" aria-hidden />
      {value ? value.charAt(0) + value.slice(1).toLowerCase() : "Unknown"}
    </span>
  );
}
