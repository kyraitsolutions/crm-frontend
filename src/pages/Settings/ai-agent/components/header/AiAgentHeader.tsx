import { Bot, Rocket, Save } from "lucide-react";
import { KyraButton } from "@/components/kyra";
import { cn } from "@/lib/utils";
import { useAiAgentStudioStore } from "../../store/ai-agent.store";

const AiAgentHeader = () => {
  const agent = useAiAgentStudioStore((state) => state.agent);
  const live = useAiAgentStudioStore((state) => state.live);
  const config = useAiAgentStudioStore((state) => state.config);
  const saving = useAiAgentStudioStore((state) => state.saving);
  const publishing = useAiAgentStudioStore((state) => state.publishing);
  const saveDraft = useAiAgentStudioStore((state) => state.saveDraft);
  const publish = useAiAgentStudioStore((state) => state.publish);

  const name = config.identity.name || agent?.name || "Chat agent";
  const busy = saving || publishing;

  return (
    <header className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-[var(--ky-border)] bg-[var(--ky-bg-surface)] px-4 py-2.5 sm:px-5">
      <div className="flex min-w-0 flex-[1_1_16rem] items-center gap-3">
        <span
          className="grid size-9 shrink-0 place-items-center rounded-lg bg-[var(--ky-primary-subtle)] text-[var(--ky-primary-text)]"
          aria-hidden
        >
          <Bot className="size-4" />
        </span>
        <div className="min-w-0">
          <p className="text-xs text-[var(--ky-text-secondary)]">AI agent</p>
          <div className="flex min-w-0 items-center gap-2">
            <h1 className="truncate text-[15px] font-semibold text-[var(--ky-text)]">{name}</h1>
            <span
              className={cn(
                "inline-flex shrink-0 items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium",
                live
                  ? "bg-[var(--ky-success-bg)] text-[var(--ky-success)]"
                  : "bg-[var(--ky-bg-surface-sunken)] text-[var(--ky-text-secondary)]",
              )}
            >
              <span className={cn("size-1.5 rounded-full", live ? "bg-[var(--ky-success)]" : "bg-[var(--ky-border-strong)]")} />
              {live ? "Live" : "Draft"}
            </span>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <KyraButton
          variant="secondary"
          size="sm"
          disabled={busy && !saving}
          loading={saving}
          loadingText="Saving…"
          onClick={() => void saveDraft()}
        >
          <Save aria-hidden />
          Save draft
        </KyraButton>
        <KyraButton
          size="sm"
          disabled={busy && !publishing}
          loading={publishing}
          loadingText="Publishing…"
          onClick={() => void publish()}
        >
          <Rocket aria-hidden />
          Go live
        </KyraButton>
      </div>
    </header>
  );
};

export default AiAgentHeader;
