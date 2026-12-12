import { useMemo } from "react";
import { Outlet, useLocation } from "react-router-dom";

import Header from "@/components/setting/Header";
import { KyraSubnavPanel, KyraSubnavTabs } from "@/components/shell/kyra-subnav";
import { activeSettingsLink, settingsGroupsFor } from "@/pages/Settings/settings-nav";
import { useAccountAccessStore } from "@/stores/account-access.store";
import { useAuthStore } from "@/stores";

// Settings (Figma 12:7522). From 1024px the menu is a panel docked beside the main sidebar
// (KyraSubnavPanel: foldable groups, icon rail, remembered on the device). Below 1024px: a
// scrolling row of tabs above the page.
// Tool pages under /settings (WhatsApp, chatflows, integrations, …) are opened from the main
// sidebar and keep their own header and full width.

function useSettingsGroups() {
  const permissions = useAccountAccessStore((state) => state.permissions);
  const userPermissions = useAuthStore((state) => state.user?.permissions);
  return useMemo(() => settingsGroupsFor(permissions ?? [], userPermissions ?? []), [permissions, userPermissions]);
}

/** Automation pages (sidebar › Automation) carry their own header: no settings breadcrumb bar. */
const OWN_HEADER = /^\/dashboard\/settings\/(chatflows|ai-agent)(\/|$)/;

const SettingLayout = () => {
  const { pathname } = useLocation();
  const active = activeSettingsLink(pathname);
  const groups = useSettingsGroups();

  if (!active && OWN_HEADER.test(pathname)) {
    return (
      <main className="min-h-full w-full bg-[var(--ky-bg-canvas)]">
        <Outlet />
      </main>
    );
  }

  if (!active) {
    // The hub (/settings) and tool pages: unchanged.
    return (
      <div className="flex min-h-full">
        <main className="w-full bg-gray-50">
          <Header />
          <Outlet />
        </main>
      </div>
    );
  }

  return (
    <div className="flex min-h-full bg-gray-50">
      <KyraSubnavPanel label="Settings" title="Settings" subtitle="Account and workspace" groups={groups} activeId={active.id} storageKey="kyra.settings" />
      <section className="min-w-0 flex-1 px-4 py-5 sm:px-6 lg:px-7">
        <KyraSubnavTabs label="Settings pages" groups={groups} activeId={active.id} />
        <Outlet />
      </section>
    </div>
  );
};

export { SettingLayout };
