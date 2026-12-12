import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useEffect, useState } from "react";
import { useAuthStore } from "@/stores";
import { useIntegrationStore } from "@/stores/integration.store";
import DataLoader from "@/components/Loader/data-loader";

export const WhatsappRouteGuard = () => {
  const accountId = useAuthStore((state) => state.accountId);

  const { getIntegration, integration, loading } = useIntegrationStore(
    (state) => state,
  );

  const location = useLocation();
  // Which workspace's connection has been checked. Until then, don't redirect: deciding on
  // the empty store sent a refresh of any sub-page (e.g. …/optin) to Connect, then Overview.
  const [checkedFor, setCheckedFor] = useState<string | null>(null);

  useEffect(() => {
    if (!accountId) return;
    let live = true;
    Promise.resolve(getIntegration("whatsapp", String(accountId)))
      .catch(() => undefined)
      .finally(() => {
        if (live) setCheckedFor(String(accountId));
      });
    return () => {
      live = false;
    };
  }, [accountId, getIntegration]);

  if (loading || (accountId && checkedFor !== String(accountId))) {
    return <DataLoader className="h-[80vh]" />;
  }

  const isConnected = integration?.connected === true;

  const isConnectPage = location.pathname === "/dashboard/settings/whatsapp";

  // Connected user is trying to open connect page
  if (isConnected && isConnectPage) {
    return <Navigate to="/dashboard/settings/whatsapp/overview" replace />;
  }

  // Disconnected user is trying to access workspace
  if (!isConnected && !isConnectPage) {
    return <Navigate to="/dashboard/settings/whatsapp" replace />;
  }

  return <Outlet />;
};
