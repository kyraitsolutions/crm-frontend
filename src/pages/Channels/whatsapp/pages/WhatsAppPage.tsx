import { BadgeCheck, Building2, CheckCircle2, CreditCard, LogIn, Phone, PhoneOff, Plug, ShieldCheck, Smartphone, UserRound, type LucideIcon } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";

import { KyraButton } from "@/components/kyra/kyra-button";
import { hasPermission, PERMISSIONS } from "@/rbac";
import { ToastMessageService } from "@/services";
import { useAuthStore } from "@/stores";
import { useAccountAccessStore } from "@/stores/account-access.store";
import { useIntegrationStore } from "@/stores/integration.store";
import type { ApiError } from "@/types";
import { WHATSAPP_SETTINGS_BASE } from "../settings/whatsapp-settings-nav";
import { WA_CARD, WhatsAppPageHeader, WhatsAppStateCard } from "../settings/WhatsAppPageHeader";
import { cn } from "@/lib/utils";
import { useWhatsAppStore } from "../store/whatsapp.store";

const toast = new ToastMessageService();
/** Connecting needs one of these (same check as Register / Disconnect on Number & connection). */
const MANAGE = [PERMISSIONS.WHATSAPP.UPDATE, "integrations.edit"];
/** Meta's Embedded Signup configuration for WhatsApp Business (Cloud API + Business app). */
const META_SIGNUP_CONFIG_ID = "887392707164005";

type TFacebookLoginResponse = { authResponse?: { code?: string } | null };
type TFacebookSdk = { login: (callback: (response: TFacebookLoginResponse) => void, options: Record<string, unknown>) => void };

/**
 * Settings › WhatsApp, before a number is connected: the "Not connected" state of Number &
 * connection (Figma N7), inside the docked WhatsApp menu. Connecting opens Meta's sign-up
 * window; once it hands back a code, the API links the number and we go to Overview.
 */
export const Whatsapp = () => {
  const navigate = useNavigate();
  const accountId = useAuthStore((state) => state.accountId);
  const permissions = useAccountAccessStore((state) => state.permissions) ?? [];
  const getIntegration = useIntegrationStore((state) => state.getIntegration);
  const connect = useWhatsAppStore((state) => state.connect);
  const [connecting, setConnecting] = useState(false);

  const canManage = hasPermission(permissions, MANAGE);

  const finishConnect = async (code: string) => {
    try {
      await connect({ code, accountId: String(accountId) });
      await getIntegration("whatsapp", String(accountId));
      toast.success("WhatsApp connected");
      navigate(`${WHATSAPP_SETTINGS_BASE}/overview`);
    } catch (error) {
      toast.error((error as ApiError)?.message || "Couldn't connect WhatsApp. Please try again.");
    } finally {
      setConnecting(false);
    }
  };

  const handleConnect = () => {
    const fb = (window as unknown as { FB?: TFacebookSdk }).FB;
    if (!fb) {
      // The Facebook SDK is blocked (ad blocker, privacy setting) or still loading.
      toast.error("Couldn't open Meta sign-in. Turn off any ad blocker for this site and reload the page.");
      return;
    }
    setConnecting(true);
    fb.login(
      (response) => {
        const code = response?.authResponse?.code;
        // Closed or cancelled in Meta's window: nothing to do.
        if (!code) {
          setConnecting(false);
          return;
        }
        void finishConnect(code);
      },
      {
        config_id: META_SIGNUP_CONFIG_ID,
        response_type: "code",
        override_default_response_type: true,
        extras: {
          setup: {},
          featureType: "whatsapp_business_app_onboarding",
          sessionInfoVersion: "3",
        },
      },
    );
  };

  return (
    <div className="w-full">
      <WhatsAppPageHeader icon={Phone} title="Number & connection" description="Manage your WhatsApp number and connection." />
      <WhatsAppStateCard
        icon={PhoneOff}
        dashed
        title="WhatsApp isn't connected to this account"
        description={
          canManage
            ? "Connect a number to send and receive WhatsApp messages."
            : "Connect a number to send and receive WhatsApp messages. Ask an admin to connect it."
        }
        action={
          canManage ? (
            <KyraButton size="md" onClick={handleConnect} loading={connecting} loadingText="Connecting…">
              <Plug className="size-4" aria-hidden /> Connect WhatsApp
            </KyraButton>
          ) : undefined
        }
      />
      <ConnectGuide />
    </div>
  );
};

const STEPS: { icon: LucideIcon; title: string; detail: string }[] = [
  { icon: LogIn, title: "Sign in with Facebook", detail: "Meta's window opens. Use the Facebook account that manages your business." },
  { icon: Building2, title: "Choose your business", detail: "Pick your business portfolio and WhatsApp Business account, or create them." },
  { icon: Smartphone, title: "Add your number", detail: "Enter the number customers will message and verify it with the code Meta sends." },
  { icon: CheckCircle2, title: "Start messaging", detail: "Kyra opens Overview. Chats arrive in your inbox, and campaigns and templates are ready." },
];

const NEEDS: { icon: LucideIcon; text: string }[] = [
  { icon: UserRound, text: "A Facebook account with admin access to your business portfolio" },
  { icon: Smartphone, text: "A phone number that can receive an SMS or call for the code. It can stay on the WhatsApp Business app" },
  { icon: BadgeCheck, text: "Your business's display name, as customers should see it" },
  { icon: CreditCard, text: "A payment method in Meta for paid messages. Track spend later in Credits & spend" },
];

/** What happens when you press Connect, and what to have ready: fewer half-finished sign-ups. */
function ConnectGuide() {
  return (
    <div className="mt-4 grid grid-cols-1 gap-4 [&>*]:min-w-0 lg:grid-cols-2">
      <section aria-labelledby="wa-connect-steps" className={cn(WA_CARD, "p-5 sm:p-6")}>
        <h2 id="wa-connect-steps" className="text-[15px] font-semibold text-[var(--ky-text)]">
          How connecting works
        </h2>
        <p className="mt-1 text-sm text-[var(--ky-text-secondary)]">About 5 minutes, all in Meta's own window.</p>
        <ol className="mt-4 space-y-4">
          {STEPS.map(({ icon: Icon, title, detail }, i) => (
            <li key={title} className="flex gap-3">
              <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-[var(--ky-primary-subtle)] text-[var(--ky-primary-text)]" aria-hidden>
                <Icon className="size-4" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-medium text-[var(--ky-text)]">
                  <span className="sr-only">Step {i + 1}: </span>
                  {title}
                </p>
                <p className="mt-0.5 text-sm leading-6 text-[var(--ky-text-secondary)]">{detail}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>
      <section aria-labelledby="wa-connect-needs" className={cn(WA_CARD, "p-5 sm:p-6")}>
        <h2 id="wa-connect-needs" className="text-[15px] font-semibold text-[var(--ky-text)]">
          What you'll need
        </h2>
        <p className="mt-1 text-sm text-[var(--ky-text-secondary)]">Have these ready before you start.</p>
        <ul className="mt-4 space-y-3.5">
          {NEEDS.map(({ icon: Icon, text }) => (
            <li key={text} className="flex gap-3 text-sm leading-6 text-[var(--ky-text)]">
              <Icon className="mt-1 size-4 shrink-0 text-[var(--ky-text-secondary)]" aria-hidden />
              {text}
            </li>
          ))}
        </ul>
        <p className="mt-5 flex items-start gap-2 rounded-xl bg-[var(--ky-bg-surface-sunken)] px-3.5 py-3 text-sm leading-6 text-[var(--ky-text-secondary)]">
          <ShieldCheck className="mt-1 size-4 shrink-0" aria-hidden />
          Kyra never sees your Facebook password. Meta gives Kyra access to this WhatsApp account only, and you can disconnect any time.
        </p>
      </section>
    </div>
  );
}
