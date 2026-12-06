import { useThemedScreen } from "@/hooks/use-theme";
import { KyraLoader } from "./kyra-loader";

// Shown while the signed-in user loads (refresh, right after sign-in). Kyra tokens, and
// `inherit`: dark when it follows a dark sign-in/onboarding screen, light before the dashboard.
const AppLoader = () => {
  useThemedScreen("inherit");
  return (
    <div className="flex h-screen w-screen flex-col items-center justify-center bg-ky-bg-canvas font-ky-ui text-ky-text">
      <div className="flex flex-col items-center rounded-2xl border border-ky-border bg-ky-bg-surface p-8 shadow-xs">
        <KyraLoader size="lg" label="Loading your workspace" />
        <p className="mt-4 animate-pulse text-sm text-ky-text-secondary">Loading your workspace…</p>
      </div>
    </div>
  );
};

export default AppLoader;
