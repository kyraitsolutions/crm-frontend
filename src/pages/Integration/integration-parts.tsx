import { AlertTriangle, CheckCircle2, CircleDashed, Clock3, Sparkles } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import { cn } from "@/lib/utils";
import { hasPermission, PERMISSIONS } from "@/rbac";
import { ToastMessageService } from "@/services";
import { useAccountAccessStore } from "@/stores/account-access.store";
import { alertManager } from "@/stores/alert.store";
import { useAuthStore } from "@/stores";

import { integrationsApi, STATE_LABEL, type TCatalogItem, type TIntegrationState, type TOverview } from "./integrations.model";

const toast = new ToastMessageService();

/** The overview for the current workspace, with reload. */
export function useIntegrations() {
  const accountId = useAuthStore((state) => state.accountId) as string | null;
  const [overview, setOverview] = useState<TOverview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!accountId) return;
    setLoading(true);
    setError(null);
    try {
      const response = await integrationsApi.overview(accountId);
      setOverview(((response.data as { doc?: TOverview })?.doc ?? null) as TOverview | null);
    } catch (err) {
      setError((err as { message?: string })?.message || "Integrations could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, [accountId]);

  useEffect(() => {
    void load();
  }, [load]);

  return { accountId: accountId ?? "", overview, error, loading, reload: load };
}

/** Who may connect / disconnect this integration. */
export function useCanManage(item: TCatalogItem) {
  const permissions = useAccountAccessStore((state) => state.permissions) ?? [];
  const specific = item.key === "whatsapp" ? PERMISSIONS.WHATSAPP.UPDATE : item.key === "facebook" ? PERMISSIONS.FACEBOOK.UPDATE : item.key === "instagram" ? PERMISSIONS.INSTAGRAM.UPDATE : null;
  return hasPermission(permissions, specific ? [PERMISSIONS.INTEGRATIONS.UPDATE, specific] : PERMISSIONS.INTEGRATIONS.UPDATE);
}

/** Asks first, then disconnects through the provider's API. */
export function confirmDisconnect(item: TCatalogItem, accountId: string, integrationId: string, done: () => void) {
  if (!item.disconnect) return;
  const shared = item.disconnect === "meta" ? " Facebook and Instagram share one connection, so both will stop." : "";
  alertManager.show({
    type: "warning",
    title: `Disconnect ${item.name}?`,
    message: `New messages and leads from ${item.name} will stop coming into Kyra. Past chats and leads stay.${shared} You can connect again any time.`,
    confirmText: "Disconnect",
    cancelText: "Cancel",
    onConfirm: async () => {
      try {
        await integrationsApi.disconnect(item.disconnect!, accountId, integrationId);
        toast.success(`${item.name} disconnected`);
        done();
      } catch (err) {
        toast.apiError((err as { message?: string })?.message || `Couldn't disconnect ${item.name}.`);
      }
    },
  });
}

export function IntegrationLogo({ item, size = "md" }: { item: TCatalogItem; size?: "md" | "lg" }) {
  const Icon = item.icon;
  return (
    <span
      aria-hidden
      className={cn("grid shrink-0 place-items-center rounded-xl", size === "lg" ? "size-14" : "size-11")}
      style={{ backgroundColor: `color-mix(in srgb, ${item.color} 14%, transparent)`, color: item.color }}
    >
      {item.logo ? (
        <img src={item.logo} alt="" decoding="async" className={size === "lg" ? "size-8" : "size-6"} />
      ) : (
        <Icon className={size === "lg" ? "size-7" : "size-5"} />
      )}
    </span>
  );
}

const BADGE: Record<TIntegrationState, { className: string; icon: typeof CheckCircle2 }> = {
  connected: { className: "bg-[var(--ky-success-bg)] text-[var(--ky-success)]", icon: CheckCircle2 },
  needs_attention: { className: "bg-[var(--ky-warning-bg)] text-[var(--ky-warning)]", icon: AlertTriangle },
  built_in: { className: "bg-[var(--ky-primary-subtle)] text-[var(--ky-primary-text)]", icon: Sparkles },
  not_connected: { className: "bg-[var(--ky-bg-surface-sunken)] text-[var(--ky-text-secondary)]", icon: CircleDashed },
  coming_soon: { className: "bg-[var(--ky-info-bg)] text-[var(--ky-info)]", icon: Clock3 },
};

export function StateBadge({ state }: { state: TIntegrationState }) {
  const { className, icon: Icon } = BADGE[state];
  return (
    <span className={cn("inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium", className)}>
      <Icon aria-hidden className="size-3.5" />
      {STATE_LABEL[state]}
    </span>
  );
}

export const BUTTON =
  "inline-flex h-9 shrink-0 items-center justify-center gap-2 rounded-lg border border-[var(--ky-border)] bg-[var(--ky-bg-surface)] px-3 text-sm font-medium text-[var(--ky-text)] outline-none transition-colors hover:bg-[var(--ky-bg-surface-sunken)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)] disabled:pointer-events-none disabled:opacity-50";
export const PRIMARY =
  "inline-flex h-9 shrink-0 items-center justify-center gap-2 rounded-lg bg-[var(--ky-brand-600)] px-3 text-sm font-semibold text-white outline-none hover:bg-[var(--ky-brand-700)] focus-visible:ring-2 focus-visible:ring-[var(--ky-brand-300)]";
export const DANGER =
  "inline-flex h-9 shrink-0 items-center justify-center gap-2 rounded-lg border border-[var(--ky-border)] bg-[var(--ky-bg-surface)] px-3 text-sm font-medium text-[var(--ky-danger)] outline-none transition-colors hover:bg-[var(--ky-danger-bg)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]";
