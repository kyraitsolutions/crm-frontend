import { KyraButton, KyraCombobox } from "@/components/kyra";
import { X } from "lucide-react";
import type { TAiAgentToolConfig } from "../../types/ai-agent.type";
import { fieldHint, fieldLabel } from "../layout/StudioSection";

const SkillConnectedTools = ({
  tools,
  connectedKeys,
  onConnect,
  onDisconnect,
  onDefineNew,
}: {
  tools: TAiAgentToolConfig[];
  connectedKeys: string[];
  onConnect: (key: string) => void;
  onDisconnect: (key: string) => void;
  onDefineNew: () => void;
}) => {
  const available = tools.filter((tool) => !connectedKeys.includes(tool.key));
  const connected = tools.filter((tool) => connectedKeys.includes(tool.key));

  return (
    <div className="space-y-3">
      <div>
        <p className={fieldLabel}>Connected tools / APIs</p>
        <p className={`mt-1 ${fieldHint}`}>
          {connected.length
            ? `${connected.length} API${connected.length === 1 ? "" : "s"} connected.`
            : "No APIs connected yet — answers come from your knowledge base."}
        </p>
      </div>

      {connected.length ? (
        <div className="flex flex-wrap gap-2">
          {connected.map((tool) => (
            <span
              key={tool.key}
              className="inline-flex items-center gap-1 rounded-full border border-[var(--ky-border)] bg-[var(--ky-bg-surface)] px-3 py-1 text-xs text-[var(--ky-text)]"
            >
              {tool.name}
              <button
                type="button"
                className="rounded-full p-0.5 text-[var(--ky-text-secondary)] hover:text-[var(--ky-text)]"
                onClick={() => onDisconnect(tool.key)}
                aria-label={`Disconnect ${tool.name}`}
              >
                <X className="size-3" />
              </button>
            </span>
          ))}
        </div>
      ) : null}

      <div className="flex flex-col gap-3 sm:flex-row">
        <KyraCombobox
          aria-label="Connect an existing API"
          className="w-full"
          options={available.map((tool) => ({ value: tool.key, label: tool.name }))}
          placeholder="Connect an existing API"
          emptyText="No APIs left to connect"
          value=""
          onValueChange={(key) => {
            if (key) onConnect(key);
          }}
        />
        <KyraButton type="button" size="sm" className="shrink-0" onClick={onDefineNew}>
          Define a new API
        </KyraButton>
      </div>
    </div>
  );
};

export default SkillConnectedTools;
