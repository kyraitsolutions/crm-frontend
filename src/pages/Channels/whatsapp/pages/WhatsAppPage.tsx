import { Phone, PhoneOff, Plug } from "lucide-react";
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
import { WhatsAppPageHeader, WhatsAppStateCard } from "../settings/WhatsAppPageHeader";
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
    </div>
  );
};
