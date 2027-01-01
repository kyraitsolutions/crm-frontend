import { Outlet, useLocation } from "react-router-dom";

import { KyraSubnavPanel, KyraSubnavTabs } from "@/components/shell/kyra-subnav";
import { activeGoogleLink, GOOGLE_GROUPS } from "@/pages/Channels/google/google-nav";

// Channels › Google, laid out like Facebook: from 1024px its menu is a panel docked beside the main
// sidebar (foldable groups, icon rail, remembered on the device); below 1024px a row of tabs.
// No connection guard: Lead forms work without a Google sign-in.

export const GoogleLayout = () => {
  const { pathname } = useLocation();
  const active = activeGoogleLink(pathname);

  return (
    <div className="flex min-h-full bg-[var(--ky-bg-canvas,#f9fafb)]">
      <KyraSubnavPanel label="Google settings" title="Google" subtitle="Ads, Business Profile & more" groups={GOOGLE_GROUPS} activeId={active?.id} storageKey="kyra.google" />
      <section className="min-w-0 flex-1 px-4 py-5 sm:px-6 lg:px-7">
        <KyraSubnavTabs label="Google pages" groups={GOOGLE_GROUPS} activeId={active?.id} />
        <Outlet />
      </section>
    </div>
  );
};
