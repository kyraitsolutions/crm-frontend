import { BookOpen, Bot, MessageSquareText, Settings2, Sparkles, Zap } from "lucide-react";
import { KyraSlidingTabs, type TSlidingTab } from "@/components/kyra";
import { AI_AGENT_TABS } from "../../constants/ai-agent.constant";
import { useAiAgentStudioStore } from "../../store/ai-agent.store";

type TTabKey = (typeof AI_AGENT_TABS)[number]["key"];

const ICONS: Record<TTabKey, typeof Bot> = {
  identity: Bot,
  voice: MessageSquareText,
  skills: Sparkles,
  knowledge: BookOpen,
  actions: Zap,
  settings: Settings2,
};

const ITEMS: TSlidingTab<TTabKey>[] = AI_AGENT_TABS.map((tab) => {
  const Icon = ICONS[tab.key];
  return { value: tab.key, label: tab.label, icon: <Icon className="size-3.5" aria-hidden /> };
});

const AiAgentTabs = () => {
  const activeTab = useAiAgentStudioStore((state) => state.activeTab) as TTabKey;
  const setActiveTab = useAiAgentStudioStore((state) => state.setActiveTab);

  return (
    <div className="sticky top-0 z-10 -mx-1 bg-[var(--ky-bg-canvas)] px-1 pb-2">
      <KyraSlidingTabs items={ITEMS} value={activeTab} onChange={setActiveTab} label="Agent sections" />
    </div>
  );
};

export default AiAgentTabs;
