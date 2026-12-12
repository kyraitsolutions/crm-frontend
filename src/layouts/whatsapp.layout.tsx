import { useMemo } from "react";
import { Outlet, useLocation } from "react-router-dom";

import { KyraSubnavPanel, KyraSubnavTabs } from "@/components/shell/kyra-subnav";
import { activeWhatsAppLink, whatsappGroupsFor } from "@/pages/Channels/whatsapp/settings/whatsapp-settings-nav";
import type { TWhatsAppAccount } from "@/pages/Channels/whatsapp/types/whatsapp.type";
import { useAccountAccessStore } from "@/stores/account-access.store";
import { useIntegrationStore } from "@/stores/integration.store";

// Settings › WhatsApp, laid out like Settings: from 1024px its menu is a panel docked beside
// the main sidebar (foldable groups, icon rail, remembered on the device); below 1024px a
// scrolling row of tabs above the page. The panel's subtitle is the connected number.

export const WhatsappLayout = () => {
  const { pathname } = useLocation();
  const permissions = useAccountAccessStore((state) => state.permissions);
  const account = useIntegrationStore((state) => state.integration?.data) as TWhatsAppAccount | undefined;
  const groups = useMemo(() => whatsappGroupsFor(permissions ?? []), [permissions]);
  const active = activeWhatsAppLink(pathname);
  const number = account?.phoneNumberInfo?.displayPhoneNumber;

  return (
    <div className="flex min-h-full bg-[var(--ky-bg-canvas,#f9fafb)]">
      <KyraSubnavPanel label="WhatsApp settings" title="WhatsApp" subtitle={number || "Business channel"} groups={groups} activeId={active?.id} storageKey="kyra.whatsapp" />
      <section className="min-w-0 flex-1 px-4 py-5 sm:px-6 lg:px-7">
        <KyraSubnavTabs label="WhatsApp pages" groups={groups} activeId={active?.id} />
        <Outlet />
      </section>
    </div>
  );
};
