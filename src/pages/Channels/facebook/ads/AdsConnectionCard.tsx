import { Megaphone, Wallet } from "lucide-react";
import { useEffect } from "react";

import { Skeleton } from "@/components/ui/skeleton";
import { FACEBOOK_PATHS } from "@/constants/routes/facebook.path";
import { cn } from "@/lib/utils";
import { WA_CARD } from "@/pages/Channels/whatsapp/settings/WhatsAppPageHeader";
import { useAuthStore } from "@/stores";

import { SeeAll } from "../settings/facebook-cards";
import { MUTED, useCanManageFacebook } from "../settings/facebook-ui";
import { useMetaAdsStore } from "../store/meta-ads.store";
import { AdAccountPicker, HealthPill, ReconnectButton, useAdsPermissions } from "./ads-ui";

// Page & connection › Ad account: whether Facebook lets Kyra run ads, and which ad account is used.

export function AdsConnectionCard({ className }: { className?: string }) {
  const accountId = useAuthStore((state) => state.accountId);
  const { status, loading, load } = useMetaAdsStore();
  const { canView } = useAdsPermissions();
  const canReconnect = useCanManageFacebook();

  useEffect(() => {
    if (accountId && canView) void load(String(accountId));
  }, [accountId, canView, load]);

  if (!canView) return null;
  const active = status?.adAccounts.find((account) => account.id === status.activeAdAccountId) ?? null;

  return (
    <section aria-labelledby="fb-ads" className={cn(WA_CARD, "min-w-0 p-5", className)}>
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 id="fb-ads" className="flex items-center gap-2 text-[15px] font-semibold text-[var(--ky-text)]">
          <Megaphone className={cn("size-4", MUTED)} aria-hidden /> Ad account
        </h2>
        {status?.adsAllowed && active && <SeeAll to={FACEBOOK_PATHS.AD_ACCOUNT} label="Details" />}
      </div>
      {!status && loading ? (
        <Skeleton className="h-14 rounded-xl" aria-hidden />
      ) : !status ? (
        <p className={cn("text-sm", MUTED)}>Couldn't check the ads connection.</p>
      ) : !status.adsAllowed ? (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className={cn("text-sm leading-6", MUTED)}>Facebook hasn't allowed Kyra to manage ads yet. Reconnect once and tick your ad account to run ads from Kyra.</p>
          {canReconnect && <ReconnectButton size="sm" label="Allow ads" />}
        </div>
      ) : status.adAccounts.length === 0 ? (
        <p className={cn("text-sm leading-6", MUTED)}>No ad account came back from Meta. Reconnect and tick one, or create it once in Meta Business settings.</p>
      ) : (
        <div className="flex flex-wrap items-center gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-[var(--ky-bg-surface-sunken)] text-[var(--ky-text-secondary)]" aria-hidden>
            <Wallet className="size-4" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-[var(--ky-text)]">{active?.name || (active ? `Ad account ${active.accountId}` : "No ad account chosen")}</p>
            <p className={cn("text-xs", MUTED)}>{active ? [active.accountId && `ID ${active.accountId}`, active.currency, active.businessName].filter(Boolean).join(" · ") : "Choose one to see ads"}</p>
          </div>
          {active && <HealthPill status={active.status} />}
          <AdAccountPicker className="w-56" />
        </div>
      )}
    </section>
  );
}
