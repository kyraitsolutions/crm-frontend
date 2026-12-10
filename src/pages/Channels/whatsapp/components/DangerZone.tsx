import { ToastMessageService } from "@/services";
import { useAuthStore } from "@/stores";
import { useIntegrationStore } from "@/stores/integration.store";
import type { ApiError } from "@/types";
import { CloudOff, Loader2 } from "lucide-react";
import { useState } from "react";
import { WA_BUTTON, WA_CARD } from "../settings/WhatsAppPageHeader";
import { useWhatsAppStore } from "../store/whatsapp.store";

const toastService = new ToastMessageService();

/** Disconnect the WhatsApp number. Asks once more before doing it: chats and campaigns stop straight away. */
export const DangerZone = () => {
  const [confirming, setConfirming] = useState(false);
  const [loadingDisconnect, setLoadingDisconnect] = useState(false);
  const accountId = useAuthStore((state) => state.accountId);
  const { integration, getIntegration } = useIntegrationStore((state) => state);
  const { disconnect } = useWhatsAppStore((state) => state);

  const handleDisconnect = async () => {
    setLoadingDisconnect(true);
    try {
      await disconnect(String(accountId), String(integration?.id));
      getIntegration("whatsapp", String(accountId));
    } catch (error) {
      toastService.error((error as ApiError)?.message || "Couldn't disconnect");
    } finally {
      setLoadingDisconnect(false);
      setConfirming(false);
    }
  };

  return (
    <section aria-labelledby="wa-disconnect-title" className={`${WA_CARD} border-[color-mix(in_oklab,var(--ky-danger)_35%,var(--ky-border))] p-5 sm:p-6`}>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          <CloudOff className="mt-0.5 size-4 shrink-0 text-[var(--ky-danger)]" aria-hidden />
          <div>
            <h2 id="wa-disconnect-title" className="text-[15px] font-semibold text-[var(--ky-text)]">
              Disconnect WhatsApp
            </h2>
            <p className="mt-1 max-w-xl text-sm text-[var(--ky-text-secondary)]">
              Stops all WhatsApp messages, chats and campaigns from this account. Past chats stay in your inbox. You can connect again any time.
            </p>
          </div>
        </div>
        {!confirming && (
          <button type="button" onClick={() => setConfirming(true)} className={`${WA_BUTTON} shrink-0 text-[var(--ky-danger)]`}>
            Disconnect
          </button>
        )}
      </div>

      {confirming && (
        <div role="alertdialog" aria-labelledby="wa-disconnect-confirm" className="mt-4 flex flex-col gap-3 rounded-xl bg-[var(--ky-danger-bg)] p-4 sm:flex-row sm:items-center sm:justify-between">
          <p id="wa-disconnect-confirm" className="text-sm font-medium text-[var(--ky-danger)]">
            Disconnect WhatsApp now? Customers' messages won't reach you until you reconnect.
          </p>
          <div className="flex shrink-0 gap-2">
            <button
              type="button"
              disabled={loadingDisconnect}
              onClick={() => void handleDisconnect()}
              className="inline-flex h-9 items-center gap-2 rounded-xl bg-[var(--ky-danger)] px-4 text-sm font-semibold text-white outline-none focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)] disabled:opacity-60"
            >
              {loadingDisconnect && <Loader2 className="size-4 animate-spin" aria-hidden />}
              {loadingDisconnect ? "Disconnecting…" : "Yes, disconnect"}
            </button>
            <button type="button" disabled={loadingDisconnect} onClick={() => setConfirming(false)} className={WA_BUTTON}>
              Keep connected
            </button>
          </div>
        </div>
      )}
    </section>
  );
};
