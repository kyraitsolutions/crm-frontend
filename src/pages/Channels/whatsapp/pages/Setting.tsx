import { AlertTriangle, Check, Loader2, Lock, Phone, PhoneOff, Plug, RotateCw, TriangleAlert } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { Skeleton } from "@/components/ui/skeleton";
import { OtpCodeInput } from "@/components/kyra/otp-code-input";
import { cn } from "@/lib/utils";
import { hasPermission, PERMISSIONS } from "@/rbac";
import { ToastMessageService } from "@/services";
import { useAuthStore } from "@/stores";
import { useAccountAccessStore } from "@/stores/account-access.store";
import { useIntegrationStore } from "@/stores/integration.store";
import type { ApiError } from "@/types";
import { formatPhone } from "@/utils/phone.utils";
import { WHATSAPP_SETTINGS_BASE } from "../settings/whatsapp-settings-nav";
import { WA_BUTTON, WA_CARD, WA_DANGER, WA_DANGER_SOFT, WA_PRIMARY, WhatsAppPageHeader, WhatsAppStateCard } from "../settings/WhatsAppPageHeader";
import { useWhatsAppStore } from "../store/whatsapp.store";
import type { TWhatsAppAccount } from "../types/whatsapp.type";

const toast = new ToastMessageService();
/** Register and disconnect need one of these (same check as the API). */
const MANAGE = [PERMISSIONS.WHATSAPP.UPDATE, "integrations.edit"];

/** A number is registered with the Cloud API unless Meta reports NOT_APPLICABLE. */
export const isNumberRegistered = (account?: TWhatsAppAccount | null) => account?.phoneNumberInfo?.platformType !== "NOT_APPLICABLE";

/** Settings › WhatsApp › Number & connection (Figma N7): registration status + PIN step, disconnect. */
const Setting = () => {
  const accountId = useAuthStore((state) => state.accountId);
  const permissions = useAccountAccessStore((state) => state.permissions) ?? [];
  const integration = useIntegrationStore((state) => state.integration);
  const getIntegration = useIntegrationStore((state) => state.getIntegration);
  const account = integration?.data as TWhatsAppAccount | undefined;

  const [state, setState] = useState<"loading" | "ready" | "error">(integration ? "ready" : "loading");

  const load = useCallback(async () => {
    if (!accountId) return;
    setState("loading");
    try {
      await getIntegration("whatsapp", String(accountId));
      setState("ready");
    } catch {
      setState("error");
    }
  }, [accountId, getIntegration]);

  // The route guard has usually loaded the connection already; only fetch when it hasn't.
  useEffect(() => {
    if (!integration) void load();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const canView = hasPermission(permissions, PERMISSIONS.WHATSAPP.VIEW) || hasPermission(permissions, "integrations.view");
  const canManage = hasPermission(permissions, MANAGE);

  return (
    <div className="w-full">
      <WhatsAppPageHeader icon={Phone} title="Number & connection" description="Manage your WhatsApp number and connection." />

      {!canView ? (
        <WhatsAppStateCard icon={Lock} title="No access" description="You don't have access to WhatsApp settings. Ask an admin." />
      ) : state === "loading" ? (
        <NumberSkeleton />
      ) : state === "error" ? (
        <WhatsAppStateCard
          icon={TriangleAlert}
          tone="warning"
          title="Couldn’t load WhatsApp settings"
          description="Something went wrong while loading your connection."
          action={
            <button type="button" onClick={() => void load()} className={WA_BUTTON}>
              <RotateCw className="size-4" aria-hidden /> Try again
            </button>
          }
        />
      ) : !account ? (
        <WhatsAppStateCard
          icon={PhoneOff}
          dashed
          title="WhatsApp isn't connected to this account"
          description="Connect a number to send and receive WhatsApp messages."
          action={
            canManage ? (
              <Link to={WHATSAPP_SETTINGS_BASE} className={WA_PRIMARY}>
                <Plug className="size-4" aria-hidden /> Connect WhatsApp
              </Link>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-4">
          <PhoneNumberCard account={account} canManage={canManage} onRegistered={() => void getIntegration("whatsapp", String(accountId))} />
          {canManage && <DisconnectCard integrationId={String(integration?.id)} />}
        </div>
      )}
    </div>
  );
};

function NumberSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading your WhatsApp number">
      <div className={cn(WA_CARD, "p-6")}>
        <Skeleton className="h-4 w-32" />
        <Skeleton className="mt-3 h-3 w-72 max-w-full" />
        <div className="mt-5 space-y-3 rounded-xl border border-[var(--ky-border)] bg-[var(--ky-bg-surface-sunken)] p-4">
          <Skeleton className="h-4 w-44" />
          <Skeleton className="h-4 w-36" />
          <Skeleton className="h-2.5 w-80 max-w-full" />
        </div>
      </div>
      <div className={cn(WA_CARD, "flex items-end justify-between gap-4 p-6")}>
        <div className="flex-1 space-y-3">
          <Skeleton className="h-4 w-44" />
          <Skeleton className="h-3 w-96 max-w-full" />
        </div>
        <Skeleton className="h-9 w-28 rounded-xl" />
      </div>
    </div>
  );
}

function PhoneNumberCard({ account, canManage, onRegistered }: { account: TWhatsAppAccount; canManage: boolean; onRegistered: () => void }) {
  const accountId = useAuthStore((state) => state.accountId);
  const registerPhoneNumber = useWhatsAppStore((state) => state.registerPhoneNumber);
  const registered = isNumberRegistered(account);

  const [pinOpen, setPinOpen] = useState(false);
  const [pin, setPin] = useState("");
  const [registering, setRegistering] = useState(false);

  const raw = account.phoneNumberInfo?.displayPhoneNumber ?? "";
  const number = (raw && formatPhone(raw.startsWith("+") ? raw : `+${raw}`)) || raw || "Your number";
  const business = account.phoneNumberInfo?.verifiedName || account.businessInfo?.name;

  const cancel = () => {
    setPinOpen(false);
    setPin("");
  };

  const register = async () => {
    if (!/^\d{6}$/.test(pin)) return;
    setRegistering(true);
    try {
      const data = await registerPhoneNumber({ accountId: String(accountId), pin });
      if (data?.success) {
        toast.success("WhatsApp number registered");
        cancel();
        onRegistered();
      } else {
        toast.error("WhatsApp didn't confirm the registration. Try again.");
      }
    } catch (error) {
      toast.apiError((error as ApiError)?.message || "Couldn't register the number");
    } finally {
      setRegistering(false);
    }
  };

  const showRegister = canManage && !registered;

  return (
    <>
      <section aria-labelledby="wa-number-title" className={cn(WA_CARD, "p-5 sm:p-6")}>
        <h2 id="wa-number-title" className="text-base font-semibold text-[var(--ky-text)]">
          Phone number
        </h2>
        <p className="mt-1 text-sm text-[var(--ky-text-secondary)]">Check whether your WhatsApp number can send and receive messages.</p>

        <div
          role="status"
          className={cn(
            "mt-5 flex flex-col gap-4 rounded-xl p-4 sm:flex-row sm:items-center sm:justify-between",
            registered ? "bg-[var(--ky-success-bg)]" : "bg-[var(--ky-warning-bg)]",
          )}
        >
          <div className="min-w-0">
            <p className="text-base font-semibold text-[var(--ky-text)] [font-variant-numeric:tabular-nums]">{number}</p>
            {business && <p className="mt-1 text-[13px] text-[var(--ky-text-secondary)]">{business}</p>}
            <p className={cn("mt-3 flex items-center gap-1.5 text-[13px] font-semibold", registered ? "text-[var(--ky-success)]" : "text-[var(--ky-warning)]")}>
              {registered ? <Check className="size-4" aria-hidden /> : <AlertTriangle className="size-4" aria-hidden />}
              {registered ? "Registered and active" : "Registration needed"}
            </p>
            <p className="mt-2 text-sm text-[var(--ky-text)]">
              {registered ? "This number is ready to send and receive WhatsApp messages." : "Register this number before sending or receiving WhatsApp messages."}
            </p>
            {!registered && !canManage && <p className="mt-2 text-[13px] text-[var(--ky-text-secondary)]">Ask an admin to register it.</p>}
          </div>
          {showRegister && !pinOpen && (
            <button type="button" onClick={() => setPinOpen(true)} className={cn(WA_PRIMARY, "hidden h-10 shrink-0 sm:inline-flex")}>
              Register number
            </button>
          )}
        </div>

        {showRegister && pinOpen && (
          <form
            className="mt-5"
            onSubmit={(e) => {
              e.preventDefault();
              void register();
            }}
          >
            <label htmlFor="wa-pin" className="text-sm font-semibold text-[var(--ky-text)]">
              6-digit PIN
            </label>
            <div className="mt-2">
              <OtpCodeInput id="wa-pin" value={pin} onChange={setPin} mask compact autoFocus disabled={registering} label="6-digit PIN" />
            </div>
            <p className="mt-3 text-[13px] text-[var(--ky-text-secondary)]">Choose a PIN and keep it safe. WhatsApp asks for it if you move this number later.</p>
            <div className="mt-4 flex justify-start gap-2 sm:justify-end">
              <button type="button" onClick={cancel} disabled={registering} className={cn(WA_BUTTON, "h-10")}>
                Cancel
              </button>
              <button type="submit" disabled={pin.length !== 6 || registering} className={cn(WA_PRIMARY, "hidden h-10 sm:inline-flex")}>
                {registering && <Loader2 className="size-4 animate-spin" aria-hidden />}
                {registering ? "Registering…" : "Register"}
              </button>
            </div>
          </form>
        )}
      </section>

      {/* Phones: the main action sits in a bar pinned to the bottom of the screen (Figma phone frames). */}
      {showRegister && (
        <div className="sticky bottom-0 z-10 -mx-4 -mb-5 border-t border-[var(--ky-border)] bg-[var(--ky-bg-surface)] px-4 py-3 sm:hidden">
          {pinOpen ? (
            <button type="button" onClick={() => void register()} disabled={pin.length !== 6 || registering} className={cn(WA_PRIMARY, "h-11 w-full")}>
              {registering && <Loader2 className="size-4 animate-spin" aria-hidden />}
              {registering ? "Registering…" : "Register"}
            </button>
          ) : (
            <button type="button" onClick={() => setPinOpen(true)} className={cn(WA_PRIMARY, "h-11 w-full")}>
              Register number
            </button>
          )}
        </div>
      )}
    </>
  );
}

function DisconnectCard({ integrationId }: { integrationId: string }) {
  const accountId = useAuthStore((state) => state.accountId);
  const getIntegration = useIntegrationStore((state) => state.getIntegration);
  const disconnect = useWhatsAppStore((state) => state.disconnect);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);

  const run = async () => {
    setBusy(true);
    try {
      await disconnect(String(accountId), integrationId);
      toast.success("WhatsApp disconnected");
      await getIntegration("whatsapp", String(accountId));
    } catch (error) {
      toast.apiError((error as ApiError)?.message || "Couldn't disconnect WhatsApp");
    } finally {
      setBusy(false);
      setConfirming(false);
    }
  };

  return (
    <section aria-labelledby="wa-disconnect-title" className="rounded-2xl border border-[color-mix(in_oklab,var(--ky-danger)_70%,var(--ky-border))] bg-[var(--ky-bg-surface)] p-5 sm:p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 id="wa-disconnect-title" className="text-base font-semibold text-[var(--ky-text)]">
            Disconnect WhatsApp
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-[var(--ky-text-secondary)]">Stops all WhatsApp messages, chats and campaigns from this account. Past chats stay in your inbox.</p>
        </div>
        {!confirming && (
          <button type="button" onClick={() => setConfirming(true)} className={cn(WA_DANGER_SOFT, "h-10 self-start sm:self-auto")}>
            Disconnect
          </button>
        )}
      </div>

      {confirming && (
        <div
          role="alertdialog"
          aria-labelledby="wa-disconnect-confirm"
          aria-describedby="wa-disconnect-confirm-text"
          className="mt-5 flex flex-col gap-4 rounded-xl border border-[color-mix(in_oklab,var(--ky-danger)_60%,var(--ky-border))] bg-[var(--ky-danger-bg)] p-4 md:flex-row md:items-center md:justify-between"
        >
          <div className="flex items-start gap-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-[var(--ky-bg-surface)] text-[var(--ky-danger)]" aria-hidden>
              <TriangleAlert className="size-[18px]" />
            </span>
            <div>
              <p id="wa-disconnect-confirm" className="text-sm font-semibold text-[var(--ky-danger)]">
                Disconnect WhatsApp now?
              </p>
              <p id="wa-disconnect-confirm-text" className="mt-0.5 text-sm text-[var(--ky-text)]">
                Customers' messages won't reach you until you reconnect.
              </p>
            </div>
          </div>
          <div className="grid shrink-0 gap-2 sm:flex [&>button]:whitespace-nowrap">
            <button type="button" autoFocus disabled={busy} onClick={() => setConfirming(false)} className={cn(WA_BUTTON, "h-10")}>
              Keep connected
            </button>
            <button type="button" disabled={busy} onClick={() => void run()} className={cn(WA_DANGER, "h-10")}>
              {busy && <Loader2 className="size-4 animate-spin" aria-hidden />}
              {busy ? "Disconnecting…" : "Yes, disconnect"}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

export default Setting;
