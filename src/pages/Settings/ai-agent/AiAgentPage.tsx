import { useEffect, useState } from "react";
import { MessageCircle } from "lucide-react";
import { FeatureGate } from "@/components/subscription/FeatureGate";
import { FEATURE } from "@/constants/subscription.constant";
import DataLoader from "@/components/Loader/data-loader";
import { KyraButton } from "@/components/kyra";
import { useAuthStore } from "@/stores";
import AiAgentHeader from "./components/header/AiAgentHeader";
import AiAgentContent from "./components/tabs/AiAgentContent";
import AiAgentTabs from "./components/tabs/AiAgentTabs";
import CreateAgentScreen from "./components/create/CreateAgentScreen";
import TrainPanel from "./components/train/TrainPanel";
import { useAiAgentStudioStore } from "./store/ai-agent.store";

const DraftBanner = () => {
  const live = useAiAgentStudioStore((state) => state.live);
  const draft = useAiAgentStudioStore((state) => state.draft);
  if (!live || !draft) return null;
  return (
    <p
      role="status"
      className="flex items-center gap-2 rounded-lg border border-[color-mix(in_oklab,var(--ky-warning)_30%,transparent)] bg-[var(--ky-warning-bg)] px-3 py-2 text-xs text-[var(--ky-warning)]"
    >
      <span className="size-1.5 shrink-0 rounded-full bg-[var(--ky-warning)]" aria-hidden />
      Draft changes are not live yet. Customers still see the last published version.
    </p>
  );
};

const AiAgentPage = () => {
  const { accountId } = useAuthStore();
  const loading = useAiAgentStudioStore((state) => state.loading);
  const agent = useAiAgentStudioStore((state) => state.agent);
  const load = useAiAgentStudioStore((state) => state.load);
  const [testOpen, setTestOpen] = useState(false);

  useEffect(() => {
    if (!accountId) return;
    void load(String(accountId));
  }, [accountId, load]);

  useEffect(() => {
    if (!testOpen) return;
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && setTestOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [testOpen]);

  return (
    <FeatureGate feature={FEATURE.WHATSAPP_AI_AGENT}>
      {loading ? (
        <DataLoader className="h-[calc(100dvh_-_8rem_-_env(safe-area-inset-bottom))] sm:h-[calc(100dvh-4rem)]" />
      ) : !agent ? (
        <CreateAgentScreen />
      ) : (
        <div className="flex h-[calc(100dvh_-_8rem_-_env(safe-area-inset-bottom))] sm:h-[calc(100dvh-4rem)] flex-col overflow-hidden bg-[var(--ky-bg-canvas)]">
          <AiAgentHeader />
          <div className="relative flex min-h-0 flex-1 gap-4 p-3 sm:p-4">
            <div className="min-w-0 flex-1 overflow-y-auto pr-1">
              <div className="mx-auto max-w-4xl space-y-3 pb-20 lg:pb-4">
                <AiAgentTabs />
                <DraftBanner />
                <AiAgentContent />
              </div>
            </div>

            <TrainPanel className="hidden lg:flex" />

            <KyraButton
              className="absolute right-4 bottom-4 z-20 shadow-[var(--ky-shadow-md)] lg:hidden"
              onClick={() => setTestOpen(true)}
            >
              <MessageCircle aria-hidden />
              Test agent
            </KyraButton>
          </div>

          {testOpen && (
            <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Test your agent">
              <button
                type="button"
                aria-label="Close test chat"
                className="absolute inset-0 bg-black/40"
                onClick={() => setTestOpen(false)}
              />
              <TrainPanel
                className="absolute inset-y-0 right-0 w-full max-w-sm rounded-none border-y-0 border-r-0 animate-in slide-in-from-right duration-200 motion-reduce:animate-none sm:rounded-l-2xl"
                onClose={() => setTestOpen(false)}
              />
            </div>
          )}
        </div>
      )}
    </FeatureGate>
  );
};

export default AiAgentPage;
