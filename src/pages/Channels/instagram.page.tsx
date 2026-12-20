import DataLoader from "@/components/Loader/data-loader";
import { FACEBOOK_PATHS } from "@/constants/routes/facebook.path";
import { useAuthStore } from "@/stores";
import { useIntegrationStore } from "@/stores/integration.store";
import { useEffect } from "react";
import { Navigate } from "react-router-dom";
import Facebook from "./facebook/pages/FacebookPage";

const Instagram = () => {
  const accountId = useAuthStore((state) => state.accountId);
  const { getIntegration, integration, loading } = useIntegrationStore(
    (state) => state,
  );

  useEffect(() => {
    if (!accountId) return;
    getIntegration("instagram", String(accountId));
  }, [accountId]);

  if (loading) {
    return <DataLoader className="h-[80vh]" />;
  }

  if (integration?.connected) {
    return <Navigate to={FACEBOOK_PATHS.OVERVIEW} replace />;
  }

  // Instagram connects through its Facebook Page: the same connect screen, padded like the Facebook menu's pages.
  return (
    <div className="min-h-full bg-[var(--ky-bg-canvas,#f9fafb)] px-4 py-5 sm:px-6 lg:px-7">
      <Facebook />
    </div>
  );
};

export default Instagram;
