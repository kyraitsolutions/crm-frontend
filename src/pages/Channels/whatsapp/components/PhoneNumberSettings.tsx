import { AlertTriangle, CheckCircle2, KeyRound, Loader2, Phone } from "lucide-react";
import { useState } from "react";

import { ToastMessageService } from "@/services";
import { useAuthStore } from "@/stores";
import { useIntegrationStore } from "@/stores/integration.store";
import { WA_BUTTON, WA_CARD, WA_PRIMARY } from "../settings/WhatsAppPageHeader";
import { useWhatsAppStore } from "../store/whatsapp.store";

interface PhoneNumberSettingsProps {
  isRegistered: boolean;
}

const toastService = new ToastMessageService();

/** Cloud API registration of the connected number: status, and the 6-digit PIN step when it isn't registered yet. */
export const PhoneNumberSettings = ({ isRegistered }: PhoneNumberSettingsProps) => {
  const accountId = useAuthStore((state) => state.accountId);
  const getIntegration = useIntegrationStore((state) => state.getIntegration);
  const registerPhoneNumber = useWhatsAppStore((state) => state.registerPhoneNumber);

  const [showPinInput, setShowPinInput] = useState(false);
  const [pin, setPin] = useState("");
  const [isRegistering, setIsRegistering] = useState(false);

  const handleRegisterNumber = async () => {
    if (!/^\d{6}$/.test(pin)) {
      toastService.error("The PIN must be exactly 6 digits");
      return;
    }
    setIsRegistering(true);
    try {
      const data = await registerPhoneNumber({ accountId: String(accountId), pin });
      if (data?.success) {
        toastService.success("Phone number registered");
        setShowPinInput(false);
        setPin("");
        void getIntegration("whatsapp", String(accountId));
      }
    } catch (error) {
      toastService.apiError((error as { message?: string })?.message || "Couldn't register the number");
    } finally {
      setIsRegistering(false);
    }
  };

  const tone = isRegistered
    ? "border-[color-mix(in_oklab,var(--ky-success)_30%,var(--ky-border))] bg-[color-mix(in_oklab,var(--ky-success)_10%,var(--ky-bg-surface))] text-[var(--ky-success)]"
    : "border-[color-mix(in_oklab,var(--ky-warning)_30%,var(--ky-border))] bg-[var(--ky-warning-bg)] text-[var(--ky-warning)]";
  const StateIcon = isRegistered ? CheckCircle2 : AlertTriangle;

  return (
    <section aria-labelledby="wa-number-title" className={`${WA_CARD} p-5 sm:p-6`}>
      <div className="flex items-start gap-3">
        <Phone className="mt-0.5 size-4 shrink-0 text-[var(--ky-text-secondary)]" aria-hidden />
        <div>
          <h2 id="wa-number-title" className="text-[15px] font-semibold text-[var(--ky-text)]">
            Phone number
          </h2>
          <p className="mt-1 text-sm text-[var(--ky-text-secondary)]">Your number must be registered with the WhatsApp Cloud API to send and receive messages.</p>
        </div>
      </div>

      <div className={`mt-4 flex items-start gap-3 rounded-xl border p-4 ${tone}`} role="status">
        <StateIcon className="mt-0.5 size-4 shrink-0" aria-hidden />
        <div>
          <p className="text-sm font-semibold">{isRegistered ? "Registered and active" : "Registration needed"}</p>
          <p className="mt-0.5 text-sm text-[var(--ky-text-secondary)]">
            {isRegistered ? "This number is ready to send and receive WhatsApp messages." : "Register this number to start sending and receiving messages."}
          </p>
        </div>
      </div>

      {!isRegistered &&
        (!showPinInput ? (
          <button type="button" onClick={() => setShowPinInput(true)} className={`${WA_PRIMARY} mt-4`}>
            <KeyRound className="size-4" aria-hidden /> Register number
          </button>
        ) : (
          <div className="mt-4 rounded-xl border border-[var(--ky-border)] bg-[var(--ky-bg-surface-sunken)] p-4">
            <label htmlFor="wa-pin" className="text-sm font-medium text-[var(--ky-text)]">
              Two-step verification PIN
            </label>
            <input
              id="wa-pin"
              value={pin}
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              placeholder="6 digits"
              onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))}
              className="mt-1.5 block h-10 w-40 rounded-xl border border-[var(--ky-border)] bg-[var(--ky-bg-surface)] px-3.5 text-sm tracking-[0.3em] text-[var(--ky-text)] outline-none placeholder:tracking-normal placeholder:text-[var(--ky-text-secondary)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]"
            />
            <p className="mt-1.5 text-xs text-[var(--ky-text-secondary)]">Choose a PIN and keep it safe. WhatsApp asks for it if you move this number later.</p>
            <div className="mt-4 flex gap-2">
              <button type="button" disabled={pin.length !== 6 || isRegistering} onClick={() => void handleRegisterNumber()} className={WA_PRIMARY}>
                {isRegistering && <Loader2 className="size-4 animate-spin" aria-hidden />}
                {isRegistering ? "Registering…" : "Register"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowPinInput(false);
                  setPin("");
                }}
                className={WA_BUTTON}
              >
                Cancel
              </button>
            </div>
          </div>
        ))}
    </section>
  );
};
