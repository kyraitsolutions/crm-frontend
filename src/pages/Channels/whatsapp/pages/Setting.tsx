import { useIntegrationStore } from "@/stores/integration.store";
import { Settings2 } from "lucide-react";
import { WhatsAppPageHeader } from "../settings/WhatsAppPageHeader";
import { SettingsTab } from "../tabs/SettingsTabs";
import type { TWhatsAppAccount } from "../types/whatsapp.type";

const Setting = () => {
  const integration = useIntegrationStore((state) => state.integration);
  const account = integration?.data as TWhatsAppAccount | undefined;
  const subtitle = [account?.businessInfo?.name, account?.phoneNumberInfo?.displayPhoneNumber].filter(Boolean).join(" · ");

  return (
    <div className="mx-auto max-w-4xl">
      <WhatsAppPageHeader icon={Settings2} title="Number & connection" description={subtitle ? `${subtitle}. Register the number or disconnect WhatsApp.` : "Register the number or disconnect WhatsApp."} />
      {account ? (
        <SettingsTab data={account} />
      ) : (
        <p className="rounded-2xl border border-dashed border-[var(--ky-border)] px-6 py-10 text-center text-sm text-[var(--ky-text-secondary)]">WhatsApp isn't connected to this account.</p>
      )}
    </div>
  );
};

export default Setting;
