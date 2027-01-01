import { AlertTriangle, BarChart3, CheckCircle2, ClipboardList, Link2, MapPin, Megaphone, RefreshCw, Search, Tags, Unplug, type LucideIcon } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";

import DataLoader from "@/components/Loader/data-loader";
import { KyraButton } from "@/components/kyra/kyra-button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { GOOGLE_PATHS } from "@/constants/routes/google.path";
import { cn } from "@/lib/utils";
import { WA_CARD, WA_DANGER_SOFT, WhatsAppPageHeader, WhatsAppStateCard } from "@/pages/Channels/whatsapp/settings/WhatsAppPageHeader";
import { hasPermission } from "@/rbac";
import { ToastMessageService } from "@/services";
import { useAuthStore } from "@/stores";
import { useAccountAccessStore } from "@/stores/account-access.store";
import type { ApiError } from "@/types";

import { googleApi, type TGoogleProductKey, type TGoogleStatus } from "./google.api";
import { GOOGLE_MANAGE, GoogleIcon } from "./google-nav";
import { useGoogleConnect } from "./use-google-connect";

const toast = new ToastMessageService();
const MUTED = "text-[var(--ky-text-secondary)]";

/** What each product brings into Kyra; "soon" ones can be allowed now and light up in later releases. */
const PRODUCT_INFO: Record<TGoogleProductKey, { icon: LucideIcon; detail: string }> = {
  ads: { icon: Megaphone, detail: "Campaign spend and cost per lead, and won leads sent back to Google Ads." },
  businessProfile: { icon: MapPin, detail: "Calls, website clicks, direction requests, reviews and posts." },
  analytics: { icon: BarChart3, detail: "Traffic sources, conversions and landing page results." },
  searchConsole: { icon: Search, detail: "Top searches, clicks, ranking position and indexing checks." },
  tagManager: { icon: Tags, detail: "A health check of your website tracking." },
};

export const useCanManageGoogle = () => hasPermission(useAccountAccessStore((state) => state.permissions) ?? [], GOOGLE_MANAGE);

/**
 * Channels › Google › Connection: one Google account per workspace; each product is allowed on its
 * own, so Google's consent page asks only for what the workspace uses.
 */
export default function GoogleConnectionPage() {
  const accountId = useAuthStore((state) => state.accountId);
  const canManage = useCanManageGoogle();
  const [status, setStatus] = useState<TGoogleStatus | null>(null);
  const [failed, setFailed] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);

  const load = useCallback(async () => {
    if (!accountId) return;
    try {
      setStatus(await googleApi.status(String(accountId)));
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, [accountId]);

  useEffect(() => {
    void load();
  }, [load]);

  const { connect, connecting } = useGoogleConnect(load);

  const disconnect = async () => {
    if (!accountId) return;
    setDisconnecting(true);
    try {
      setStatus(await googleApi.disconnect(String(accountId)));
      setConfirmOpen(false);
      toast.success("Google disconnected");
    } catch (error) {
      toast.error((error as ApiError)?.message || "Couldn't disconnect Google. Try again.");
    } finally {
      setDisconnecting(false);
    }
  };

  const header = <WhatsAppPageHeader eyebrow="Google" icon={Link2} title="Connection" description="Connect your Google account to bring Google Ads, Business Profile, Analytics and Search Console into Kyra." />;

  if (failed && !status) {
    return (
      <div className="w-full">
        {header}
        <WhatsAppStateCard
          icon={AlertTriangle}
          tone="warning"
          title="Couldn't load the Google connection"
          action={
            <KyraButton variant="secondary" size="sm" onClick={() => void load()}>
              <RefreshCw className="size-4" aria-hidden /> Try again
            </KyraButton>
          }
        />
      </div>
    );
  }
  if (!status) return <DataLoader className="h-[60vh]" />;

  return (
    <div className="w-full">
      {header}

      {!status.configured && (
        <div role="alert" className="mb-4 flex items-start gap-3 rounded-2xl border border-[var(--ky-warning)]/40 bg-[var(--ky-warning-bg)] p-4 text-sm text-[var(--ky-text)]">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-[var(--ky-warning)]" aria-hidden />
          <p>
            Google sign-in isn't set up on this server yet, so connecting is off for now. Google Ads lead forms already work:{" "}
            <Link to={GOOGLE_PATHS.LEAD_FORMS} className="font-medium text-[var(--ky-primary-text)] underline-offset-2 hover:underline">
              set them up
            </Link>
            .
          </p>
        </div>
      )}

      {status.connected && status.account ? (
        <section aria-labelledby="google-account" className={cn(WA_CARD, "flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6")}>
          <div className="flex min-w-0 items-center gap-3">
            <AccountAvatar src={status.account.picture} />
            <div className="min-w-0">
              <h2 id="google-account" className="truncate text-[15px] font-semibold text-[var(--ky-text)]">
                {status.account.name}
              </h2>
              <p className={cn("truncate text-sm", MUTED)}>
                {status.account.email}
                {status.connectedAt ? ` · connected ${new Date(status.connectedAt).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}` : ""}
              </p>
            </div>
          </div>
          <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-[var(--ky-success-bg)] px-2.5 py-1 text-xs font-medium text-[var(--ky-success)]">
            <CheckCircle2 className="size-3.5" aria-hidden /> Connected
          </span>
        </section>
      ) : (
        <WhatsAppStateCard
          icon={GoogleIcon}
          dashed
          title="Google isn't connected to this account"
          description={
            canManage
              ? "Sign in with the Google account that runs your ads and Business Profile. You choose which products Kyra may use."
              : "Ask an admin to connect the Google account that runs your ads and Business Profile."
          }
          action={
            canManage && status.configured ? (
              <KyraButton size="md" onClick={() => void connect(["ads"])} loading={connecting !== null} loadingText="Waiting for Google…">
                <GoogleIcon className="size-4" /> Connect Google
              </KyraButton>
            ) : undefined
          }
        />
      )}

      <section aria-labelledby="google-products" className={cn(WA_CARD, "mt-4")}>
        <div className="border-b border-[var(--ky-border)] px-5 py-4 sm:px-6">
          <h2 id="google-products" className="text-[15px] font-semibold text-[var(--ky-text)]">
            Google products
          </h2>
          <p className={cn("mt-0.5 text-sm", MUTED)}>Allow each one on its own. Google asks you to confirm on its own page.</p>
        </div>
        <ul className="divide-y divide-[var(--ky-border)]">
          {status.products.map((product) => {
            const { icon: Icon, detail } = PRODUCT_INFO[product.key];
            return (
              <li key={product.key} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                <div className="flex min-w-0 gap-3">
                  <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-[var(--ky-primary-subtle)] text-[var(--ky-primary-text)]" aria-hidden>
                    <Icon className="size-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[var(--ky-text)]">{product.label}</p>
                    <p className={cn("mt-0.5 text-sm leading-6", MUTED)}>{detail}</p>
                  </div>
                </div>
                {product.granted ? (
                  <span className="inline-flex w-fit shrink-0 items-center gap-1.5 text-sm font-medium text-[var(--ky-success)]">
                    <CheckCircle2 className="size-4" aria-hidden /> Allowed
                  </span>
                ) : canManage && status.configured ? (
                  <KyraButton
                    variant="secondary"
                    size="sm"
                    className="w-fit shrink-0"
                    onClick={() => void connect([product.key])}
                    disabled={connecting !== null && connecting !== product.key}
                    loading={connecting === product.key}
                    loadingText="Waiting…"
                    aria-label={`Allow ${product.label}`}
                  >
                    Allow
                  </KyraButton>
                ) : (
                  <span className={cn("shrink-0 text-sm", MUTED)}>Not allowed</span>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      <Link
        to={GOOGLE_PATHS.LEAD_FORMS}
        className={cn(WA_CARD, "mt-4 flex items-center gap-3 p-5 transition-colors hover:bg-[var(--ky-bg-surface-sunken)] sm:p-6")}
      >
        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-[var(--ky-primary-subtle)] text-[var(--ky-primary-text)]" aria-hidden>
          <ClipboardList className="size-4" />
        </span>
        <span className="min-w-0">
          <span className="block text-sm font-medium text-[var(--ky-text)]">Google Ads lead forms</span>
          <span className={cn("block text-sm", MUTED)}>Get lead form leads in Kyra, with your WhatsApp follow-up, without signing in to Google.</span>
        </span>
      </Link>

      {canManage && status.connected && (
        <section aria-labelledby="google-disconnect" className={cn(WA_CARD, "mt-4 flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between")}>
          <div>
            <h2 id="google-disconnect" className="text-[15px] font-semibold text-[var(--ky-text)]">
              Disconnect Google
            </h2>
            <p className={cn("mt-0.5 text-sm", MUTED)}>Removes Kyra's access from the Google account. Lead forms keep sending leads.</p>
          </div>
          <button type="button" className={WA_DANGER_SOFT} onClick={() => setConfirmOpen(true)}>
            <Unplug className="size-4" aria-hidden /> Disconnect
          </button>
        </section>
      )}

      <Dialog open={confirmOpen} onOpenChange={(open) => !disconnecting && setConfirmOpen(open)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Disconnect Google?</DialogTitle>
            <DialogDescription>
              Kyra stops using {status.account?.email || "this Google account"} for every Google product. Google Ads lead forms keep working. You can connect again any time.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <KyraButton variant="secondary" onClick={() => setConfirmOpen(false)} disabled={disconnecting}>
              Cancel
            </KyraButton>
            <KyraButton variant="danger-solid" loading={disconnecting} loadingText="Disconnecting…" onClick={() => void disconnect()}>
              Disconnect
            </KyraButton>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function AccountAvatar({ src }: { src?: string }) {
  const [broken, setBroken] = useState(false);
  if (src && !broken) return <img src={src} alt="" referrerPolicy="no-referrer" onError={() => setBroken(true)} className="size-11 shrink-0 rounded-full object-cover ring-1 ring-[var(--ky-border)]" />;
  return (
    <span className="grid size-11 shrink-0 place-items-center rounded-full bg-[var(--ky-bg-surface-sunken)] text-[var(--ky-text-secondary)]" aria-hidden>
      <GoogleIcon className="size-5" />
    </span>
  );
}
