import { Building2, CircleAlert, Megaphone, Plus, RefreshCw, ShieldCheck, Wallet } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { FaFacebook } from "react-icons/fa";
import { Link } from "react-router-dom";

import { KyraButton } from "@/components/kyra/kyra-button";
import { KyraCombobox } from "@/components/kyra/kyra-combobox";
import { Skeleton } from "@/components/ui/skeleton";
import { FACEBOOK_PATHS } from "@/constants/routes/facebook.path";
import { cn } from "@/lib/utils";
import { WA_CARD, WhatsAppStateCard } from "@/pages/Channels/whatsapp/settings/WhatsAppPageHeader";
import { hasPermission, PERMISSIONS } from "@/rbac";
import { ToastMessageService } from "@/services";
import { useAuthStore } from "@/stores";
import { useAccountAccessStore } from "@/stores/account-access.store";
import type { ApiError } from "@/types";

import { MUTED, useCanManageFacebook } from "../settings/facebook-ui";
import { useMetaAdsStore } from "../store/meta-ads.store";
import { useFacebookConnect } from "../utils/use-facebook-connect";
import type { TAccountHealth, TAdsStatus, TBudget, TDeliveryTone, TSentAlert, TStoredAdAccount } from "./meta-ads.api";

// Pieces shared by Channels › Facebook › Ads (overview, campaigns, ad account, budget alerts).

const toast = new ToastMessageService();

/** "Create ad" in a page header, for people with the Meta Ads create permission. */
export function CreateAdButton() {
  const { canCreate } = useAdsPermissions();
  if (!canCreate) return null;
  return (
    <KyraButton size="sm" asChild>
      <Link to={FACEBOOK_PATHS.CREATE_AD}>
        <Plus className="size-4" aria-hidden /> Create ad
      </Link>
    </KyraButton>
  );
}

/** A campaign's own page (Campaigns › one campaign). */
export const campaignPath = (id: string) => `${FACEBOOK_PATHS.CAMPAIGNS}/${id}`;

export const ALERT_KIND_LABEL: Record<TSentAlert["kind"], string> = {
  spend_cap: "Spending limit",
  campaign_budget: "Campaign budget",
  adset_budget: "Ad set budget",
  account_issue: "Ad account",
};

export const useAdsPermissions = () => {
  const permissions = useAccountAccessStore((state) => state.permissions) ?? [];
  return {
    canView: hasPermission(permissions, PERMISSIONS.META_ADS.VIEW),
    canCreate: hasPermission(permissions, PERMISSIONS.META_ADS.CREATE),
    canEdit: hasPermission(permissions, PERMISSIONS.META_ADS.EDIT),
    /** Publish, pause / resume and change budgets or the spending limit: spends money. */
    canPublish: hasPermission(permissions, PERMISSIONS.META_ADS.PUBLISH),
  };
};

/** ₹1,234.50 in the ad account's currency; compact (₹1.2L / $12K) for tiles when asked. */
export function formatMoney(value: number | null | undefined, currency?: string | null, compact = false) {
  if (value == null || Number.isNaN(value)) return "—";
  try {
    return new Intl.NumberFormat(undefined, {
      style: "currency",
      currency: currency || "INR",
      maximumFractionDigits: compact ? 1 : 2,
      ...(compact && Math.abs(value) >= 10_000 ? { notation: "compact" } : {}),
    }).format(value);
  } catch {
    return `${value.toFixed(2)} ${currency ?? ""}`.trim();
  }
}

export const formatPercent = (value: number | null | undefined, digits = 1) =>
  value == null ? "—" : `${value.toLocaleString(undefined, { maximumFractionDigits: digits })}%`;

const TONE_CLASS: Record<TDeliveryTone, string> = {
  live: "bg-[var(--ky-success-bg)] text-[var(--ky-success)]",
  paused: "bg-[var(--ky-bg-surface-sunken)] text-[var(--ky-text-secondary)]",
  review: "bg-[var(--ky-info-bg)] text-[var(--ky-info)]",
  issue: "bg-[var(--ky-danger-bg)] text-[var(--ky-danger)]",
  ended: "bg-[var(--ky-bg-surface-sunken)] text-[var(--ky-text-secondary)] opacity-80",
};

/** Campaign / ad set / ad delivery: Active, Paused, In review, Rejected, Needs attention, Ended. */
export function DeliveryPill({ status }: { status: { label: string; tone: TDeliveryTone } }) {
  return (
    <span className={cn("inline-flex items-center gap-1 whitespace-nowrap rounded-md px-1.5 py-0.5 text-xs font-medium", TONE_CLASS[status.tone])}>
      <span className="size-1.5 rounded-full bg-current" aria-hidden />
      {status.label}
    </span>
  );
}

const HEALTH_TONE: Record<TAccountHealth, TDeliveryTone> = { active: "live", attention: "issue", disabled: "issue", closed: "ended" };

export function HealthPill({ status }: { status: { label: string; health: TAccountHealth } }) {
  return <DeliveryPill status={{ label: status.label, tone: HEALTH_TONE[status.health] }} />;
}

/** How much of a budget or limit is left: bar + "₹90 of ₹500 left today". */
export function BudgetBar({ budget, currency, threshold = 20, compact }: { budget: TBudget; currency: string | null; threshold?: number; compact?: boolean }) {
  if (!budget) return <span className={cn("text-xs", MUTED)}>Budget set on ad sets</span>;
  const low = budget.percentLeft <= threshold;
  const used = Math.min(Math.max(100 - budget.percentLeft, 0), 100);
  return (
    <div className="min-w-0">
      <div
        className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--ky-bg-surface-sunken)]"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(used)}
        aria-label={`${Math.round(used)}% of the ${budget.kind} budget spent`}
      >
        <div className={cn("h-full rounded-full", low ? "bg-[var(--ky-warning)]" : "bg-[var(--ky-brand-solid)]")} style={{ width: `${used}%` }} />
      </div>
      <p className={cn("mt-1 truncate text-xs tabular-nums", low ? "font-medium text-[var(--ky-warning)]" : MUTED)}>
        {formatMoney(budget.left, currency)} {compact ? "left" : `of ${formatMoney(budget.total, currency)} left`}
        {budget.kind === "daily" ? " today" : " in total"}
      </p>
    </div>
  );
}

const accountLabel = (account: TStoredAdAccount) => account.name || `Ad account ${account.accountId ?? account.id}`;

/** Which ad account the Ads screens use. Hidden with one account; switching needs metaAds.edit. */
export function AdAccountPicker({ className }: { className?: string }) {
  const accountId = useAuthStore((state) => state.accountId);
  const status = useMetaAdsStore((state) => state.status);
  const setActive = useMetaAdsStore((state) => state.setActive);
  const { canEdit } = useAdsPermissions();
  const [switching, setSwitching] = useState(false);
  const accounts = status?.adAccounts ?? [];
  if (accounts.length <= 1) return null;

  const onChange = async (id: string) => {
    if (!accountId || id === status?.activeAdAccountId) return;
    setSwitching(true);
    try {
      await setActive(String(accountId), id);
      toast.success(`Showing ${accountLabel(accounts.find((account) => account.id === id) ?? accounts[0])}`);
    } catch (error) {
      toast.error((error as ApiError)?.message || "Couldn't switch the ad account. Try again.");
    } finally {
      setSwitching(false);
    }
  };

  return (
    <KyraCombobox
      aria-label="Ad account"
      value={status?.activeAdAccountId ?? ""}
      onValueChange={(value) => void onChange(value)}
      disabled={switching || !canEdit}
      title={canEdit ? undefined : "Ask an admin to switch the ad account"}
      searchable={accounts.length > 6}
      className={cn("h-9 w-60 max-w-full", className)}
      options={accounts.map((account) => ({
        value: account.id,
        label: accountLabel(account),
        hint: account.currency ?? undefined,
        keywords: [account.accountId, account.businessName].filter((word): word is string => Boolean(word)),
        leading: <Wallet className="size-4 text-[var(--ky-text-secondary)]" aria-hidden />,
      }))}
    />
  );
}

/** "Reconnect Facebook" that grants the ads permissions, then reads the ad accounts again. */
export function ReconnectButton({ label = "Reconnect Facebook", size = "md" }: { label?: string; size?: "sm" | "md" }) {
  const accountId = useAuthStore((state) => state.accountId);
  const load = useMetaAdsStore((state) => state.load);
  const { connect, connecting } = useFacebookConnect(async () => {
    if (accountId) await load(String(accountId), true);
  }, "Facebook reconnected");
  return (
    <KyraButton size={size} onClick={() => void connect()} loading={connecting} loadingText="Waiting for Facebook…">
      <FaFacebook className="size-4" aria-hidden /> {label}
    </KyraButton>
  );
}

const WHAT_ADS_NEED = [
  { icon: Wallet, text: "See spend, results and the money left on each ad account" },
  { icon: Megaphone, text: "Create, pause and edit campaigns without opening Facebook" },
  { icon: ShieldCheck, text: "Get an alert before a budget or spending limit runs out" },
];

function AllowAdsCard({ status }: { status: TAdsStatus }) {
  const canReconnect = useCanManageFacebook();
  return (
    <section className={cn(WA_CARD, "px-6 py-9 text-center")} aria-labelledby="ads-allow">
      <span className="mx-auto grid size-11 place-items-center rounded-xl bg-[var(--ky-primary-subtle)] text-[var(--ky-primary-text)]" aria-hidden>
        <Megaphone className="size-5" />
      </span>
      <h2 id="ads-allow" className="mt-4 text-base font-semibold text-[var(--ky-text)]">
        Allow Kyra to manage your Meta ads
      </h2>
      <p className={cn("mx-auto mt-2 max-w-lg text-sm leading-6", MUTED)}>
        Facebook is connected for Pages and Lead Ads, but not for ad accounts yet. Reconnect once and tick your ad account in Meta's window.
      </p>
      <ul className="mx-auto mt-5 grid max-w-2xl gap-3 text-left sm:grid-cols-3">
        {WHAT_ADS_NEED.map(({ icon: Icon, text }) => (
          <li key={text} className="flex items-start gap-2.5 rounded-xl bg-[var(--ky-bg-surface-sunken)] p-3 text-[13px] leading-5 text-[var(--ky-text)]">
            <Icon className="mt-0.5 size-4 shrink-0 text-[var(--ky-primary-text)]" aria-hidden /> {text}
          </li>
        ))}
      </ul>
      <div className="mt-6 flex justify-center">{canReconnect ? <ReconnectButton /> : <p className={cn("text-sm", MUTED)}>Ask an admin to reconnect Facebook.</p>}</div>
      {status.missingScopes.length > 0 && <p className={cn("mt-4 text-xs", MUTED)}>Permissions Facebook hasn't granted yet: {status.missingScopes.join(", ")}</p>}
    </section>
  );
}

function NoAdAccountCard() {
  const accountId = useAuthStore((state) => state.accountId);
  const sync = useMetaAdsStore((state) => state.sync);
  const { canEdit } = useAdsPermissions();
  const canReconnect = useCanManageFacebook();
  const [syncing, setSyncing] = useState(false);
  const refresh = async () => {
    if (!accountId) return;
    setSyncing(true);
    try {
      await sync(String(accountId));
    } catch (error) {
      toast.error((error as ApiError)?.message || "Couldn't read the ad accounts. Try again.");
    } finally {
      setSyncing(false);
    }
  };
  return (
    <WhatsAppStateCard
      icon={Building2}
      dashed
      title="No ad account on this Facebook connection"
      description="Meta didn't share an ad account. If you have one, reconnect and tick it in Meta's window; if not, an ad account is created once in Meta Business settings, then everything else happens here."
      action={
        <div className="flex flex-wrap justify-center gap-2">
          {canEdit && (
            <KyraButton variant="secondary" size="md" onClick={() => void refresh()} loading={syncing} loadingText="Checking…">
              <RefreshCw className="size-4" aria-hidden /> Check again
            </KyraButton>
          )}
          {canReconnect && <ReconnectButton />}
        </div>
      }
    />
  );
}

function ChooseAdAccountCard({ status }: { status: TAdsStatus }) {
  const accountId = useAuthStore((state) => state.accountId);
  const setActive = useMetaAdsStore((state) => state.setActive);
  const { canEdit } = useAdsPermissions();
  const [saving, setSaving] = useState<string | null>(null);
  const choose = async (id: string) => {
    if (!accountId) return;
    setSaving(id);
    try {
      await setActive(String(accountId), id);
    } catch (error) {
      toast.error((error as ApiError)?.message || "Couldn't choose the ad account. Try again.");
    } finally {
      setSaving(null);
    }
  };
  return (
    <section className={cn(WA_CARD, "p-5")} aria-labelledby="ads-choose">
      <h2 id="ads-choose" className="text-[15px] font-semibold text-[var(--ky-text)]">
        Choose the ad account to work with
      </h2>
      <p className={cn("mt-1 text-sm", MUTED)}>You can switch any time from the top of each Ads page.</p>
      <ul className="mt-4 divide-y divide-[var(--ky-border)]">
        {status.adAccounts.map((account) => (
          <li key={account.id} className="flex flex-wrap items-center gap-3 py-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-[var(--ky-bg-surface-sunken)] text-[var(--ky-text-secondary)]" aria-hidden>
              <Wallet className="size-4" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-[var(--ky-text)]">{accountLabel(account)}</p>
              <p className={cn("text-xs", MUTED)}>{[account.accountId && `ID ${account.accountId}`, account.currency, account.businessName].filter(Boolean).join(" · ")}</p>
            </div>
            <HealthPill status={account.status} />
            {canEdit && (
              <KyraButton size="sm" variant="secondary" loading={saving === account.id} loadingText="Choosing…" disabled={Boolean(saving)} onClick={() => void choose(account.id)}>
                Use this account
              </KyraButton>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * Loads whether ads are allowed and which ad account is chosen, and shows the right step until
 * there is one: reconnect for ads, no ad account, choose one. Then renders the page.
 */
export function AdsGate({ header, children }: { /** Shown above the setup steps (the page renders its own when ready). */ header?: ReactNode; children: (status: TAdsStatus) => ReactNode }) {
  const accountId = useAuthStore((state) => state.accountId);
  const { status, loading, error, load } = useMetaAdsStore();

  useEffect(() => {
    if (accountId) void load(String(accountId));
  }, [accountId, load]);

  const step = (node: ReactNode) => (
    <>
      {header}
      {node}
    </>
  );

  if (!status && loading) {
    return step(
      <div className="space-y-4" aria-hidden>
        <div className="grid gap-4 sm:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-[118px] rounded-2xl" />
          ))}
        </div>
        <Skeleton className="h-72 rounded-2xl" />
      </div>,
    );
  }
  if (!status) {
    return step(
      <WhatsAppStateCard
        icon={CircleAlert}
        tone="warning"
        title="Couldn't check the ads connection"
        description={error || "Try again in a moment."}
        action={
          <KyraButton variant="secondary" size="md" onClick={() => accountId && void load(String(accountId), true)}>
            <RefreshCw className="size-4" aria-hidden /> Try again
          </KyraButton>
        }
      />,
    );
  }
  if (!status.adsAllowed) return step(<AllowAdsCard status={status} />);
  if (status.adAccounts.length === 0) return step(<NoAdAccountCard />);
  if (!status.activeAdAccountId) return step(<ChooseAdAccountCard status={status} />);
  return <>{children(status)}</>;
}

/** An error code from the API that means the client has to reconnect Facebook. */
export const needsReconnect = (error: unknown) => {
  const code = (error as ApiError)?.code;
  return code === "META_TOKEN_EXPIRED" || code === "META_ADS_PERMISSION";
};
