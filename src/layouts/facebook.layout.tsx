import { Outlet, useLocation } from "react-router-dom";

import { KyraSubnavPanel, KyraSubnavTabs } from "@/components/shell/kyra-subnav";
import { activeFacebookLink, facebookGroupsFor } from "@/pages/Channels/facebook/settings/facebook-settings-nav";
import { useActiveFacebookPage } from "@/pages/Channels/facebook/utils/pages";
import { hasPermission, PERMISSIONS } from "@/rbac";
import { useAccountAccessStore } from "@/stores/account-access.store";
import { useIntegrationStore } from "@/stores/integration.store";

// Settings › Facebook, laid out like Settings › WhatsApp: from 1024px its menu is a panel docked
// beside the main sidebar (foldable groups, icon rail, remembered on the device); below 1024px a
// scrolling row of tabs above the page. The panel's subtitle is the Page being viewed.

export const FacebookLayout = () => {
  const { pathname } = useLocation();
  const connected = useIntegrationStore((state) => state.integration?.connected === true && state.integration?.provider === "facebook");
  const { activePage } = useActiveFacebookPage();
  const permissions = useAccountAccessStore((state) => state.permissions) ?? [];
  const groups = facebookGroupsFor(connected, hasPermission(permissions, PERMISSIONS.META_ADS.VIEW), hasPermission(permissions, PERMISSIONS.META_ADS.CREATE));
  const active = activeFacebookLink(pathname);

  return (
    <div className="flex min-h-full bg-[var(--ky-bg-canvas,#f9fafb)]">
      <KyraSubnavPanel
        label="Facebook settings"
        title="Facebook"
        subtitle={connected ? activePage?.name || "Page, Ads & Lead Ads" : "Page, Ads & Lead Ads"}
        groups={groups}
        activeId={active?.id}
        storageKey="kyra.facebook"
      />
      <section className="min-w-0 flex-1 px-4 py-5 sm:px-6 lg:px-7">
        <KyraSubnavTabs label="Facebook pages" groups={groups} activeId={active?.id} />
        <Outlet />
      </section>
    </div>
  );
};
