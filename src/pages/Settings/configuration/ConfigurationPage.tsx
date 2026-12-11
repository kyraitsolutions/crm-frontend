import { useEffect } from "react";
import { Navigate, useParams, useSearchParams } from "react-router-dom";

import { hasPermission, PERMISSIONS } from "@/rbac";
import { useAuthStore } from "@/stores";
import { useAccountAccessStore } from "@/stores/account-access.store";
import AutomationSection from "./components/sections/AutomationSection";
import StatusSection from "./components/sections/StatusSection";
import { configPathOf, configTabFromPath, isConfigTab } from "./constants/configuration.constants";
import { useConfigurationStore } from "./store/configuration.store";

// Settings › Configuration (N11 settings frame). Lead statuses, conversation statuses and
// automations are three pages in the Settings menu's "Configuration" group
// (/settings/configuration/:section), so the page itself has no tab bar and uses the full width.
// /settings/configuration and the old ?tab= links redirect to the right section.

const ConfigurationPage = () => {
  const { section } = useParams<{ section?: string }>();
  const [params] = useSearchParams();
  const activeTab = configTabFromPath(section);
  const setActiveTab = useConfigurationStore((s) => s.setActiveTab);
  const getConfigurations = useConfigurationStore((s) => s.getConfigurations);

  const user = useAuthStore((s) => s.user);
  const accountPermissions = useAccountAccessStore((s) => s.permissions);
  const canEdit = hasPermission([...(accountPermissions ?? []), ...(user?.permissions ?? [])], PERMISSIONS.CONFIGURATION.UPDATE);

  useEffect(() => {
    if (!activeTab) return;
    setActiveTab(activeTab);
    void getConfigurations();
  }, [activeTab, setActiveTab, getConfigurations]);

  if (!activeTab) {
    const legacy = params.get("tab");
    const target = configPathOf(isConfigTab(legacy) ? legacy : "lead-status");
    // Relative to /settings/configuration (with or without an unknown section after it).
    return <Navigate to={section ? `../${target}` : target} replace relative="path" />;
  }

  return (
    <div className="w-full pb-4">
      {activeTab === "automation-pipeline" ? <AutomationSection canEdit={canEdit} /> : <StatusSection key={activeTab} tab={activeTab} canEdit={canEdit} />}
    </div>
  );
};

export default ConfigurationPage;
