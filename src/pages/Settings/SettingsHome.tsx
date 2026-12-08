import { Navigate } from "react-router-dom";

import SettingPage from "@/pages/setting.page";

/** Width from which the Settings menu is docked beside the page (KyraSubnavPanel). */
const DOCKED_MENU = "(min-width: 1024px)";

/**
 * /settings. Figma N11 "Settings": on desktop the side panel is the menu and Profile is the
 * first page, so open Profile. Below 1024px the card list is the menu (it also reaches the
 * channel, bot and integration pages that aren't in the panel).
 */
const SettingsHome = () => {
  const docked = typeof window !== "undefined" && window.matchMedia?.(DOCKED_MENU).matches;
  if (docked) return <Navigate to="profile" replace />;
  return <SettingPage />;
};

export default SettingsHome;
