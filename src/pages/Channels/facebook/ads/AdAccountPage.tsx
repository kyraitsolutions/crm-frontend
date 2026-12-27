import { Building2, CreditCard, ExternalLink, Gauge, Pencil, RefreshCw, Wallet } from "lucide-react";
import { useCallback, useEffect, useState, type ReactNode } from "react";

import { KyraButton } from "@/components/kyra/kyra-button";
import { KyraFieldLabel } from "@/components/kyra/kyra-field-label";
import { kyraInputClass } from "@/components/kyra/kyra-field-styles";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { WA_CARD, WhatsAppPageHeader } from "@/pages/Channels/whatsapp/settings/WhatsAppPageHeader";
import { ToastMessageService } from "@/services";
import { useAuthStore } from "@/stores";
import type { ApiError } from "@/types";

import { FacebookError, FacebookNotice, formatDate, MUTED, RefreshButton } from "../settings/facebook-ui";
import { useMetaAdsStore } from "../store/meta-ads.store";
import { AdAccountPicker, AdsGate, formatMoney, formatPercent, HealthPill, needsReconnect, ReconnectButton, useAdsPermissions } from "./ads-ui";
import { metaAdsApi, type TAdAccountDetails, type TAdsStatus } from "./meta-ads.api";

// Channels › Facebook › Ads › Ad account: who owns it, its status, money spent, the spending limit
// (changed here, needs the publish permission) and every ad account on the connection. Adding funds
// or a card is the one thing Meta keeps on its own billing page (no API), so that is a link.

const toast = new ToastMessageService();


function Card({ id, title, icon: Icon, children, className, action }: { id: string; title: string; icon: typeof Wallet; children: ReactNode; className?: string; action?: ReactNode }) {
  return (
    <section aria-labelledby={id} className={cn(WA_CARD, "min-w-0 p-5", className)}>
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 id={id} className="flex items-center gap-2 text-[15px] font-semibold text-[var(--ky-text)]">
          <Icon className={cn("size-4", MUTED)} aria-hidden /> {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 py-2.5 text-sm">
      <dt className={MUTED}>{label}</dt>
      <dd className="min-w-0 break-words text-right text-[var(--ky-text)]">{children}</dd>
    </div>
  );
}

function SpendCapDialog({ open, onOpenChange, account, onSaved }: { open: boolean; onOpenChange: (open: boolean) => void; account: TAdAccountDetails; onSaved: (account: TAdAccountDetails) => void }) {
  const accountId = useAuthStore((state) => state.accountId);
  const [value, setValue] = useState("");
  const [saving, setSaving] = useState<"save" | "remove" | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setValue(account.spendCap ? String(account.spendCap) : "");
      setError(null);
    }
  }, [open, account.spendCap]);

  const amount = Number(value);
  const valid = value.trim() !== "" && Number.isFinite(amount) && amount > account.amountSpent;

  const save = async (remove: boolean) => {
    if (!accountId) return;
    if (!remove && !valid) {
      setError(`Enter more than ${formatMoney(account.amountSpent, account.currency)}, which is already spent.`);
      return;
    }
    setSaving(remove ? "remove" : "save");
    setError(null);
    try {
      const updated = await metaAdsApi.saveSpendCap(String(accountId), remove ? null : amount);
      onSaved(updated);
      toast.success(remove ? "Spending limit removed" : `Spending limit set to ${formatMoney(updated.spendCap ?? amount, updated.currency)}`);
      onOpenChange(false);
    } catch (err) {
      setError((err as ApiError)?.message || "Meta didn't accept the new limit. Try again.");
    } finally {
      setSaving(null);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !saving && onOpenChange(next)}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Spending limit</DialogTitle>
          <DialogDescription>
            When total spend reaches the limit, Meta pauses every ad on {account.name || "this ad account"}. Already spent: {formatMoney(account.amountSpent, account.currency)}.
          </DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void save(false);
          }}
          className="space-y-2"
        >
          <KyraFieldLabel htmlFor="ads-spend-cap" label={`Limit (${account.currency ?? "currency"})`} requirement="required" />
          <input
            id="ads-spend-cap"
            inputMode="decimal"
            autoFocus
            value={value}
            onChange={(event) => setValue(event.target.value.replace(/[^\d.]/g, ""))}
            className={kyraInputClass}
            placeholder={String(Math.ceil(account.amountSpent + 1000))}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? "ads-spend-cap-error" : undefined}
          />
          {error && (
            <p id="ads-spend-cap-error" className="text-xs text-[var(--ky-danger)]">
              {error}
            </p>
          )}
          <DialogFooter className="gap-2 pt-3 sm:justify-between">
            {account.spendCap ? (
              <KyraButton type="button" variant="ghost" onClick={() => void save(true)} loading={saving === "remove"} loadingText="Removing…" disabled={Boolean(saving)}>
                Remove limit
              </KyraButton>
            ) : (
              <span />
            )}
            <div className="flex gap-2">
              <KyraButton type="button" variant="secondary" onClick={() => onOpenChange(false)} disabled={Boolean(saving)}>
                Cancel
              </KyraButton>
              <KyraButton type="submit" loading={saving === "save"} loadingText="Saving…" disabled={Boolean(saving)}>
                Save limit
              </KyraButton>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function AdAccountsCard({ status }: { status: TAdsStatus }) {
  const accountId = useAuthStore((state) => state.accountId);
  const { sync, setActive } = useMetaAdsStore();
  const { canEdit } = useAdsPermissions();
  const [busy, setBusy] = useState<string | null>(null);

  const run = async (key: string, work: () => Promise<void>, done: string) => {
    setBusy(key);
    try {
      await work();
      toast.success(done);
    } catch (error) {
      toast.error((error as ApiError)?.message || "Meta didn't answer. Try again.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <Card
      id="ads-accounts"
      icon={Building2}
      title={status.adAccounts.length === 1 ? "Ad account on this connection" : `Ad accounts on this connection (${status.adAccounts.length})`}
      className="lg:col-span-3"
      action={
        canEdit && (
          <KyraButton variant="secondary" size="sm" loading={busy === "sync"} loadingText="Checking…" onClick={() => accountId && void run("sync", () => sync(String(accountId)), "Ad accounts refreshed")}>
            <RefreshCw className="size-4" aria-hidden /> Refresh list
          </KyraButton>
        )
      }
    >
      <ul className="divide-y divide-[var(--ky-border)]">
        {status.adAccounts.map((account) => {
          const active = account.id === status.activeAdAccountId;
          return (
            <li key={account.id} className="flex flex-wrap items-center gap-3 py-3">
              <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-[var(--ky-bg-surface-sunken)] text-[var(--ky-text-secondary)]" aria-hidden>
                <Wallet className="size-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-[var(--ky-text)]">
                  <span className="min-w-0 break-words">{account.name || `Ad account ${account.accountId}`}</span>
                  {active && <span className="rounded-md bg-[var(--ky-primary-subtle)] px-1.5 py-0.5 text-[11px] font-semibold text-[var(--ky-primary-text)]">In use</span>}
                </p>
                <p className={cn("text-xs", MUTED)}>{[account.accountId && `ID ${account.accountId}`, account.currency, account.timezoneName, account.businessName].filter(Boolean).join(" · ")}</p>
              </div>
              <HealthPill status={account.status} />
              {!active && canEdit && (
                <KyraButton
                  variant="secondary"
                  size="sm"
                  loading={busy === account.id}
                  loadingText="Switching…"
                  disabled={Boolean(busy)}
                  onClick={() => accountId && void run(account.id, () => setActive(String(accountId), account.id), `Now using ${account.name || "this ad account"}`)}
                >
                  Use this account
                </KyraButton>
              )}
            </li>
          );
        })}
      </ul>
      {status.syncedAt && <p className={cn("mt-2 text-xs", MUTED)}>List read from Meta {formatDate(status.syncedAt, true)}. New ad account missing? Refresh, or reconnect Facebook and tick it.</p>}
    </Card>
  );
}

function AccountBody({ status }: { status: TAdsStatus }) {
  const accountId = useAuthStore((state) => state.accountId);
  const version = useMetaAdsStore((state) => state.version);
  const { canPublish } = useAdsPermissions();
  const [account, setAccount] = useState<TAdAccountDetails | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [loading, setLoading] = useState(true);
  const [capOpen, setCapOpen] = useState(false);

  const load = useCallback(async () => {
    if (!accountId) return;
    setLoading(true);
    setError(null);
    try {
      setAccount(await metaAdsApi.adAccount(String(accountId)));
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [accountId]);

  useEffect(() => {
    void load();
  }, [load, version]);

  const cap = account?.spendCapLeft ?? null;
  const used = cap ? Math.min(100, Math.max(0, 100 - cap.percentLeft)) : 0;

  return (
    <>
      <WhatsAppPageHeader
        eyebrow="Facebook · Ads"
        icon={Wallet}
        title="Ad account"
        description="Status, money spent and the spending limit of the ad account your ads run on."
        actions={
          <>
            <AdAccountPicker />
            <RefreshButton onClick={() => void load()} loading={loading} />
          </>
        }
      />

      {loading && !account ? (
        <div className="grid gap-4 lg:grid-cols-3" aria-hidden>
          <Skeleton className="h-64 rounded-2xl lg:col-span-2" />
          <Skeleton className="h-64 rounded-2xl" />
        </div>
      ) : error && !account ? (
        needsReconnect(error) ? (
          <div className="space-y-4">
            <FacebookNotice>{(error as ApiError).message}</FacebookNotice>
            <ReconnectButton />
          </div>
        ) : (
          <FacebookError message={(error as ApiError)?.message || "The ad account couldn't be loaded."} onRetry={() => void load()} />
        )
      ) : account ? (
        <div className={cn("grid grid-cols-1 gap-4 transition-opacity [&>*]:min-w-0 lg:grid-cols-3", loading && "opacity-60")}>
          {account.status.health !== "active" && (
            <div className="lg:col-span-3">
              <FacebookNotice tone="danger">
                {account.name || "This ad account"} is {account.status.label.toLowerCase()}
                {account.disableReason ? `: ${account.disableReason}` : ""}. Ads don't run until Meta clears it
                {account.status.label.toLowerCase().includes("payment") ? " (settle the payment on Meta's billing page)" : ""}.
              </FacebookNotice>
            </div>
          )}

          <Card
            id="ads-limit"
            icon={Gauge}
            title="Spending limit"
            className="lg:col-span-2"
            action={
              canPublish && (
                <KyraButton variant="secondary" size="sm" onClick={() => setCapOpen(true)}>
                  <Pencil className="size-4" aria-hidden /> {account.spendCap ? "Change limit" : "Set a limit"}
                </KyraButton>
              )
            }
          >
            {cap ? (
              <div>
                <p className="text-2xl font-semibold tabular-nums text-[var(--ky-text)]">
                  {formatMoney(cap.left, account.currency)} <span className={cn("text-sm font-normal", MUTED)}>left of {formatMoney(cap.cap, account.currency)}</span>
                </p>
                <div
                  className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[var(--ky-bg-surface-sunken)]"
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(used)}
                  aria-label={`${Math.round(used)}% of the spending limit used`}
                >
                  <div className={cn("h-full rounded-full", cap.percentLeft <= 20 ? "bg-[var(--ky-warning)]" : "bg-[var(--ky-brand-solid)]")} style={{ width: `${used}%` }} />
                </div>
                <p className={cn("mt-2 text-xs", MUTED)}>
                  {formatPercent(cap.percentLeft)} left. When it reaches zero Meta pauses every ad; raise the limit to keep them running.
                </p>
              </div>
            ) : (
              <p className={cn("text-sm leading-6", MUTED)}>
                No spending limit: ads run until their own budgets end. A limit is a safety net: Meta pauses every ad on the account once total spend reaches it.
              </p>
            )}
            {!canPublish && <p className={cn("mt-3 text-xs", MUTED)}>Changing the limit needs the Meta Ads "send" permission (Owner and Admin by default).</p>}
          </Card>

          <Card id="ads-money" icon={CreditCard} title="Payments">
            <dl className="divide-y divide-[var(--ky-border)]">
              <Detail label="Spent all time">{formatMoney(account.amountSpent, account.currency)}</Detail>
              {!account.isPrepay && <Detail label="Bill so far">{formatMoney(account.balanceDue, account.currency)}</Detail>}
              <Detail label="Payment">{account.isPrepay ? "Prepaid funds" : "Card / automatic"}</Detail>
              {account.paymentMethod && <Detail label="Method">{account.paymentMethod}</Detail>}
              {account.minDailyBudget != null && <Detail label="Smallest daily budget">{formatMoney(account.minDailyBudget, account.currency)}</Detail>}
            </dl>
            {account.billingUrl && (
              <a
                href={account.billingUrl}
                target="_blank"
                rel="noreferrer"
                className="mt-3 inline-flex items-center gap-1 text-[13px] font-medium text-[var(--ky-primary-text)] underline-offset-2 hover:underline"
              >
                {account.isPrepay ? "Add funds on Meta" : "Payment methods on Meta"} <ExternalLink className="size-3.5" aria-hidden />
                <span className="sr-only">(opens in a new tab)</span>
              </a>
            )}
          </Card>

          <Card id="ads-details" icon={Building2} title="Details" className="lg:col-span-3">
            <dl className="grid gap-x-8 divide-y divide-[var(--ky-border)] md:grid-cols-2 md:divide-y-0">
              <div className="divide-y divide-[var(--ky-border)]">
                <Detail label="Name">{account.name || "—"}</Detail>
                <Detail label="Ad account ID">
                  <span className="font-mono text-[13px]">{account.accountId || account.id}</span>
                </Detail>
                <Detail label="Status">
                  <HealthPill status={account.status} />
                </Detail>
              </div>
              <div className="divide-y divide-[var(--ky-border)]">
                <Detail label="Business">{account.businessName || "Personal ad account"}</Detail>
                <Detail label="Currency">{account.currency || "—"}</Detail>
                <Detail label="Time zone">{account.timezoneName || "—"}</Detail>
              </div>
            </dl>
          </Card>

          <AdAccountsCard status={status} />

          <SpendCapDialog open={capOpen} onOpenChange={setCapOpen} account={account} onSaved={setAccount} />
        </div>
      ) : null}
    </>
  );
}

export default function AdAccountPage() {
  return (
    <div className="w-full">
      <AdsGate header={<WhatsAppPageHeader eyebrow="Facebook · Ads" icon={Wallet} title="Ad account" description="Status, money spent and the spending limit of the ad account your ads run on." />}>
        {(status) => <AccountBody status={status} />}
      </AdsGate>
    </div>
  );
}
