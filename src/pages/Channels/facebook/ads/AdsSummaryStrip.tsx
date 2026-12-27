import { Coins, Megaphone, UserPlus, Wallet } from "lucide-react";
import { useEffect, useState } from "react";

import { Skeleton } from "@/components/ui/skeleton";
import { FACEBOOK_PATHS } from "@/constants/routes/facebook.path";
import { cn } from "@/lib/utils";
import { formatCount } from "@/pages/Dashboard/home/dashboard-home.utils";
import { WA_CARD } from "@/pages/Channels/whatsapp/settings/WhatsAppPageHeader";
import { useAuthStore } from "@/stores";

import { SeeAll, type TPeriod } from "../settings/facebook-cards";
import { MUTED, useCanManageFacebook } from "../settings/facebook-ui";
import { useMetaAdsStore } from "../store/meta-ads.store";
import { formatMoney, ReconnectButton, useAdsPermissions } from "./ads-ui";
import { metaAdsApi, type TAdsOverview } from "./meta-ads.api";

// Facebook › Overview › Ads: spend, leads from ads and money left for the same period, with a link
// to Ads overview. Hidden without the Meta Ads view permission; an invite to allow ads otherwise.

function Mini({ icon: Icon, label, value, warn }: { icon: typeof Coins; label: string; value: string; warn?: boolean }) {
  return (
    <div className="flex min-w-0 items-center gap-3 rounded-xl bg-[var(--ky-bg-surface-sunken)] px-3.5 py-3">
      <Icon className={cn("size-4 shrink-0", warn ? "text-[var(--ky-warning)]" : MUTED)} aria-hidden />
      <div className="min-w-0">
        <p className={cn("truncate text-xs", MUTED)}>{label}</p>
        <p className={cn("truncate text-base font-semibold tabular-nums", warn ? "text-[var(--ky-warning)]" : "text-[var(--ky-text)]")}>{value}</p>
      </div>
    </div>
  );
}

export function AdsSummaryStrip({ period }: { period: TPeriod }) {
  const accountId = useAuthStore((state) => state.accountId);
  const { status, load, version } = useMetaAdsStore();
  const { canView } = useAdsPermissions();
  const canReconnect = useCanManageFacebook();
  const [data, setData] = useState<TAdsOverview | null>(null);
  const [failed, setFailed] = useState(false);
  const ready = Boolean(status?.adsAllowed && status.activeAdAccountId);

  useEffect(() => {
    if (accountId && canView) void load(String(accountId));
  }, [accountId, canView, load]);

  useEffect(() => {
    if (!accountId || !ready) return;
    let alive = true;
    setFailed(false);
    metaAdsApi
      .overview(String(accountId), period)
      .then((doc) => alive && setData(doc))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [accountId, ready, period, version]);

  if (!canView || !status) return null;

  if (!status.adsAllowed) {
    return (
      <section className={cn(WA_CARD, "flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between")} aria-labelledby="fb-ads-invite">
        <div className="flex items-start gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-[var(--ky-primary-subtle)] text-[var(--ky-primary-text)]" aria-hidden>
            <Megaphone className="size-4" />
          </span>
          <div>
            <h2 id="fb-ads-invite" className="text-[15px] font-semibold text-[var(--ky-text)]">
              Run your Meta ads from Kyra
            </h2>
            <p className={cn("mt-0.5 text-sm", MUTED)}>See spend and budgets, create ads and get low-budget alerts, without opening Facebook.</p>
          </div>
        </div>
        {canReconnect && <ReconnectButton size="sm" label="Allow ads" />}
      </section>
    );
  }
  if (!ready || failed) return null;

  const cap = data?.account.spendCapLeft ?? null;
  return (
    <section className={cn(WA_CARD, "p-5")} aria-labelledby="fb-ads-summary">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 id="fb-ads-summary" className="flex items-center gap-2 text-[15px] font-semibold text-[var(--ky-text)]">
          <Megaphone className={cn("size-4", MUTED)} aria-hidden /> Ads · {period} days
        </h2>
        <SeeAll to={FACEBOOK_PATHS.ADS} label="Ads overview" />
      </div>
      {!data ? (
        <Skeleton className="h-16 rounded-xl" aria-hidden />
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Mini icon={Coins} label="Spend" value={formatMoney(data.totals.spend, data.account.currency)} />
          <Mini icon={UserPlus} label="Leads from ads" value={formatCount(data.totals.leads)} />
          <Mini icon={Megaphone} label="Active campaigns" value={formatCount(data.campaigns.active)} />
          <Mini
            icon={Wallet}
            label={cap ? "Left under limit" : "Spent all time"}
            value={cap ? formatMoney(cap.left, data.account.currency) : formatMoney(data.account.amountSpent, data.account.currency)}
            warn={Boolean(cap && cap.percentLeft <= 20)}
          />
        </div>
      )}
    </section>
  );
}
