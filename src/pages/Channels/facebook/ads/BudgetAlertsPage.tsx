import { BellRing, Clock, History, ShieldAlert, Wallet, Megaphone, Settings2 } from "lucide-react";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";

import { KyraButton } from "@/components/kyra/kyra-button";
import { KyraSelectField } from "@/components/kyra/kyra-select";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { WA_CARD, WhatsAppPageHeader } from "@/pages/Channels/whatsapp/settings/WhatsAppPageHeader";
import { ToastMessageService } from "@/services";
import { useAuthStore } from "@/stores";
import type { ApiError } from "@/types";
import { timeAgo } from "@/utils/date.utils";

import { FacebookError, FacebookNotice, formatDate, MUTED } from "../settings/facebook-ui";
import { ALERT_KIND_LABEL, AdsGate, formatPercent, useAdsPermissions } from "./ads-ui";
import { metaAdsApi, type TAlertSettings } from "./meta-ads.api";

// Channels › Facebook › Ads › Budget alerts: when Kyra warns before money runs out. The worker
// checks every hour; each alert goes out once (per day for daily budgets and the limit). Who gets
// it, and by email or in-app, is set like every other alert in Settings › Notifications.

const toast = new ToastMessageService();
const THRESHOLDS = [10, 15, 20, 25, 30, 40, 50].map((n) => ({ value: String(n), label: `${n}% or less left` }));

function Row({ icon: Icon, title, description, control, children }: { icon: typeof Wallet; title: string; description: string; control?: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex flex-col gap-4 py-5 first:pt-1 last:pb-1 sm:flex-row sm:items-start sm:justify-between">
      <div className="flex min-w-0 items-start gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-[var(--ky-bg-surface-sunken)] text-[var(--ky-text-secondary)]" aria-hidden>
          <Icon className="size-4" />
        </span>
        <div className="min-w-0">
          <p className="text-sm font-medium text-[var(--ky-text)]">{title}</p>
          <p className={cn("mt-0.5 max-w-xl text-[13px] leading-5", MUTED)}>{description}</p>
        </div>
      </div>
      {control && <div className="shrink-0 sm:w-56">{control}</div>}
      {children}
    </div>
  );
}

function AlertsBody() {
  const accountId = useAuthStore((state) => state.accountId);
  const { canEdit } = useAdsPermissions();
  const [data, setData] = useState<TAlertSettings | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  const load = useCallback(async () => {
    if (!accountId) return;
    setLoading(true);
    setError(null);
    try {
      setData(await metaAdsApi.alertSettings(String(accountId)));
    } catch (err) {
      setError((err as ApiError)?.message || "Budget alerts couldn't be loaded.");
    } finally {
      setLoading(false);
    }
  }, [accountId]);

  useEffect(() => {
    void load();
  }, [load]);

  const save = async (field: string, body: Parameters<typeof metaAdsApi.saveAlertSettings>[1]) => {
    if (!accountId || !data) return;
    const before = data;
    setData({ ...data, ...body });
    setSaving(field);
    try {
      setData(await metaAdsApi.saveAlertSettings(String(accountId), body));
      toast.success("Budget alerts saved");
    } catch (err) {
      setData(before);
      toast.error((err as ApiError)?.message || "Couldn't save. Try again.");
    } finally {
      setSaving(null);
    }
  };

  const checkNow = async () => {
    if (!accountId) return;
    setChecking(true);
    try {
      const result = await metaAdsApi.checkNow(String(accountId));
      setData(result);
      toast.success(result.sent ? `${result.sent} new ${result.sent === 1 ? "alert" : "alerts"} sent` : "All budgets look fine. No new alerts.");
    } catch (err) {
      toast.error((err as ApiError)?.message || "Couldn't check the budgets. Try again.");
    } finally {
      setChecking(false);
    }
  };

  const header = (
    <WhatsAppPageHeader
      eyebrow="Facebook · Ads"
      icon={BellRing}
      title="Budget alerts"
      description="Get told before an ad budget or the spending limit runs out, so ads don't stop by surprise."
      actions={
        canEdit && data?.enabled ? (
          <KyraButton variant="secondary" size="sm" onClick={() => void checkNow()} loading={checking} loadingText="Checking…">
            <Clock className="size-4" aria-hidden /> Check now
          </KyraButton>
        ) : undefined
      }
    />
  );

  if (loading && !data) {
    return (
      <>
        {header}
        <Skeleton className="h-80 rounded-2xl" aria-hidden />
      </>
    );
  }
  if (error && !data) {
    return (
      <>
        {header}
        <FacebookError message={error} onRetry={() => void load()} />
      </>
    );
  }
  if (!data) return header;
  const off = !data.enabled;

  return (
    <>
      {header}
      <div className="grid grid-cols-1 gap-4 [&>*]:min-w-0 lg:grid-cols-3">
        <section aria-labelledby="alerts-rules" className={cn(WA_CARD, "p-5 lg:col-span-2")}>
          <div className="flex items-center justify-between gap-3 border-b border-[var(--ky-border)] pb-4">
            <div>
              <h2 id="alerts-rules" className="text-[15px] font-semibold text-[var(--ky-text)]">
                Low-budget alerts
              </h2>
              <p className={cn("mt-0.5 text-[13px]", MUTED)}>{off ? "Off: Kyra won't warn about budgets." : "On: Kyra checks every hour."}</p>
            </div>
            <label className="flex shrink-0 items-center gap-2 text-xs font-medium text-[var(--ky-text-secondary)]">
              <span>{data.enabled ? "On" : "Off"}</span>
              <Switch
                checked={data.enabled}
                disabled={!canEdit || saving === "enabled"}
                onCheckedChange={(on) => void save("enabled", { enabled: on })}
                aria-label="Low-budget alerts"
                className="data-[state=checked]:bg-[var(--ky-brand-solid)]"
              />
            </label>
          </div>

          <div className={cn("divide-y divide-[var(--ky-border)] transition-opacity", off && "pointer-events-none opacity-50")} aria-disabled={off || undefined}>
            <Row
              icon={Wallet}
              title="Ad account spending limit"
              description="When total spend gets close to the account's spending limit. At the limit Meta pauses every ad."
              control={
                <KyraSelectField
                  id="alerts-account"
                  label="Alert when"
                  options={THRESHOLDS}
                  value={String(data.accountThresholdPercent)}
                  onValueChange={(value) => void save("account", { accountThresholdPercent: Number(value) })}
                  disabled={!canEdit || off || saving === "account"}
                />
              }
            />
            <Row
              icon={Megaphone}
              title="Campaign and ad set budgets"
              description="When a running campaign's (or ad set's) daily or total budget is nearly spent. Daily budgets alert at most once a day."
              control={
                <KyraSelectField
                  id="alerts-campaign"
                  label="Alert when"
                  options={THRESHOLDS}
                  value={String(data.campaignThresholdPercent)}
                  onValueChange={(value) => void save("campaign", { campaignThresholdPercent: Number(value) })}
                  disabled={!canEdit || off || saving === "campaign"}
                />
              }
            />
            <Row
              icon={ShieldAlert}
              title="Ad account problems"
              description="When Meta disables the ad account, a payment fails or the account goes under review, so ads stop."
              control={
                <label className="flex items-center justify-end gap-2 text-xs font-medium text-[var(--ky-text-secondary)]">
                  <span>{data.accountIssues ? "On" : "Off"}</span>
                  <Switch
                    checked={data.accountIssues}
                    disabled={!canEdit || off || saving === "issues"}
                    onCheckedChange={(on) => void save("issues", { accountIssues: on })}
                    aria-label="Ad account problems"
                    className="data-[state=checked]:bg-[var(--ky-brand-solid)]"
                  />
                </label>
              }
            />
          </div>

          <div className={cn("mt-4 flex flex-col gap-2 rounded-xl bg-[var(--ky-bg-surface-sunken)] p-3.5 text-[13px] sm:flex-row sm:items-center sm:justify-between", MUTED)}>
            <span className="flex items-center gap-2">
              <Settings2 className="size-4 shrink-0" aria-hidden /> Who gets these alerts, and by email or in-app, is set in Notifications ("Meta ads budget running low").
            </span>
            <Link to="/dashboard/settings/notifications" className="shrink-0 font-medium text-[var(--ky-primary-text)] underline-offset-2 hover:underline">
              Notification settings
            </Link>
          </div>
          {!canEdit && <p className={cn("mt-3 text-xs", MUTED)}>Changing these needs the Meta Ads edit permission.</p>}
        </section>

        <section aria-labelledby="alerts-recent" className={cn(WA_CARD, "min-w-0 p-5")}>
          <h2 id="alerts-recent" className="flex items-center gap-2 text-[15px] font-semibold text-[var(--ky-text)]">
            <History className={cn("size-4", MUTED)} aria-hidden /> Sent lately
          </h2>
          <p className={cn("mt-1 text-xs", MUTED)}>
            {data.lastCheckedAt ? `Last checked ${timeAgo(data.lastCheckedAt)}` : "Not checked yet: the first check runs within the hour."}
          </p>
          {data.lastCheckError && (
            <div className="mt-3">
              <FacebookNotice>Last check failed: {data.lastCheckError}</FacebookNotice>
            </div>
          )}
          {data.recent.length === 0 ? (
            <p className={cn("py-8 text-center text-sm", MUTED)}>No alerts in the last 40 days.</p>
          ) : (
            <ul className="mt-3 divide-y divide-[var(--ky-border)]">
              {data.recent.map((alert) => (
                <li key={alert.id} className="py-3">
                  <p className="truncate text-sm font-medium text-[var(--ky-text)]">{alert.entityName || ALERT_KIND_LABEL[alert.kind]}</p>
                  <p className={cn("text-xs", MUTED)}>
                    {ALERT_KIND_LABEL[alert.kind]}
                    {alert.percentLeft != null && ` · ${formatPercent(alert.percentLeft)} left`} · {formatDate(alert.sentAt, true)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}

export default function BudgetAlertsPage() {
  return (
    <div className="w-full">
      <AdsGate header={<WhatsAppPageHeader eyebrow="Facebook · Ads" icon={BellRing} title="Budget alerts" description="Get told before an ad budget or the spending limit runs out, so ads don't stop by surprise." />}>
        {() => <AlertsBody />}
      </AdsGate>
    </div>
  );
}
