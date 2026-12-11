import { ExpirationPrompt } from "@/components/subscription/ExpirationPrompt";
import { NotificationPopups } from "@/pages/Notification/components/NotificationPopups";
import { TrialBanner } from "@/components/subscription/TrialBanner";
import { KyraSidebar, useSidebarCollapsed } from "@/components/shell/kyra-sidebar";
import { KyraTopbar } from "@/components/shell/kyra-topbar";
import { KyraBottomBar, KyraNavDrawer } from "@/components/shell/kyra-mobile-nav";
import { ToastMessageService } from "@/services";
import { AccountService } from "@/services/account.service";
import { useAuthStore } from "@/stores";
import { useThemedScreen } from "@/hooks/use-theme";
import { AccountAccessManager } from "@/stores/account-access.store";
import { AccountsStoreManager } from "@/stores/accounts.store";
import type { ApiError } from "@/types";
import { SocketProvider } from "@/websocket/socket.provider";
import { Suspense, useEffect, useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import ContactPopup from "@/pages/Contact/components/ContactPopup";
import { KyraBareFrame } from "@/components/shell/kyra-bare-frame";
import { ROUTES } from "@/constants/routes";
import { EmailComposeWindow } from "@/components/email/compose/EmailComposeWindow";

export function AppLayout() {
  const accountStoreManager = new AccountsStoreManager();
  const accountAccessManager = new AccountAccessManager();

  const accountService = new AccountService();
  const toastService = new ToastMessageService();

  const { accountId } = useAuthStore((state) => state);
  // Light / dark for the whole app (light until the user picks a mode; see ThemeUtils).
  useThemedScreen("dashboard");
  const { collapsed, toggle } = useSidebarCollapsed();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const { pathname } = useLocation();

  // Close the drawer when the page changes (back button included).
  useEffect(() => setDrawerOpen(false), [pathname]);

  // fetch accounts list
  const fetchAccounts = async () => {
    try {
      const response = await accountService.getAccounts();

      if (response.status === 200) {
        accountStoreManager.setAccounts(response?.data?.docs);
      }
    } catch (error) {
      console.error("Error fetching accounts:", error);
    }
  };

  // fetch account access (RBAC permissions)
  const fetchAccountAccess = async (accountId: string) => {
    try {
      const res = await accountService.getAccountAccess(accountId);

      if (res?.status === 200) {
        accountAccessManager.setAccess(res.data?.doc);
      }
    } catch (error) {
      const err = error as ApiError;
      toastService?.apiError(err.message || "Failed to fetch account access");
    }
  };

  // fetch accounts initially
  useEffect(() => {
    fetchAccounts();
  }, []);

  // fetch account access when accountId changes
  useEffect(() => {
    if (!accountId) return;

    fetchAccountAccess(accountId);
  }, [accountId]);

  // Workspace picker (Figma N1): before a workspace is open, /dashboard is a page of its own
  // with just the logo and Sign out; the sidebar and top bar need a workspace.
  if (!accountId && pathname.replace(/\/+$/, "") === ROUTES.DASHBOARD) {
    return <KyraBareFrame action="signout"><Suspense fallback={null}><Outlet /></Suspense></KyraBareFrame>;
  }

  return (
    <SocketProvider accountId={String(accountId)}>
      {/* data-kyra-app-shell: the notifications prompt waits for the dashboard itself. */}
      <div data-kyra-app-shell className="flex h-dvh w-full bg-gray-50">
        {/* From 1024px: the sidebar, full or rail. Below: the drawer, opened from the top bar. */}
        <KyraSidebar collapsed={collapsed} onToggle={toggle} className="hidden lg:flex" />
        <KyraNavDrawer open={drawerOpen} onOpenChange={setDrawerOpen} />

        {/* data-kyra-content: dark mode for legacy pages (styles/kyra-dark-legacy.css). */}
        <main data-kyra-content className="relative flex min-w-0 flex-1 flex-col overflow-hidden">
          <TrialBanner />
          <ExpirationPrompt />
          <KyraTopbar onOpenMenu={() => setDrawerOpen(true)} />

          {/* relative: absolutely positioned bits inside pages (sr-only labels, hidden inputs, tooltips)
              are placed in this scroll area. Without it they were placed against the window and
              stretched it, so the whole page scrolled past the shell into blank space. */}
          <div data-kyra-scroll className="hide-scrollbar relative min-h-0 w-full min-w-0 flex-1 overflow-y-auto overflow-x-hidden">
            {/* Pages are loaded on demand (routes/*.tsx); the shell stays while one loads. */}
            <Suspense fallback={null}>
              <Outlet />
            </Suspense>
          </div>

          <KyraBottomBar onMore={() => setDrawerOpen(true)} />
        </main>
      </div>
      <ContactPopup />
      <NotificationPopups />
      {/* Gmail-style compose window: opened from anywhere with useEmailCompose().openCompose(). */}
      <EmailComposeWindow />
    </SocketProvider>
  );
}
