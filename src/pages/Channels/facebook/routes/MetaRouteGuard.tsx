import { useEffect, useState } from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";

import DataLoader from "@/components/Loader/data-loader";
import { FACEBOOK_PATHS } from "@/constants/routes/facebook.path";
import { useAuthStore } from "@/stores";
import { useIntegrationStore } from "@/stores/integration.store";

/**
 * Settings › Facebook opens the connect page until a Page is connected, and the Facebook pages
 * after. It waits for this workspace's own answer first (the store may still hold another
 * channel's, e.g. WhatsApp's); later reloads (switching Page, disconnecting) keep the page on
 * screen instead of blanking it.
 */
export const MetaRouteGuard = () => {
  const accountId = useAuthStore((state) => state.accountId);
  const integration = useIntegrationStore((state) => state.integration);
  const getIntegration = useIntegrationStore((state) => state.getIntegration);
  const location = useLocation();
  const [checkedFor, setCheckedFor] = useState<string | null>(null);

  useEffect(() => {
    if (!accountId) return;
    let live = true;
    getIntegration("facebook", String(accountId))
      .catch(() => undefined)
      .finally(() => {
        if (live) setCheckedFor(String(accountId));
      });
    return () => {
      live = false;
    };
  }, [accountId, getIntegration]);

  const path = location.pathname.replace(/\/+$/, "");
  if (path === FACEBOOK_PATHS.CALLBACK) return <Outlet />;
  if (!accountId || checkedFor !== String(accountId)) return <DataLoader className="h-[80vh]" />;

  const isConnected = integration?.connected === true && integration?.provider === "facebook";
  const isConnectPage = path === FACEBOOK_PATHS.ROOT;

  if (isConnected && isConnectPage) return <Navigate to={FACEBOOK_PATHS.OVERVIEW} replace />;
  if (!isConnected && !isConnectPage) return <Navigate to={FACEBOOK_PATHS.ROOT} replace />;

  return <Outlet />;
};
