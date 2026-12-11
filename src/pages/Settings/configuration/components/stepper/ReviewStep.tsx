import { ArrowRight, Filter, Send, Workflow, Zap } from "lucide-react";
import React, { useEffect, useState, type ReactNode } from "react";

import { KyraButton } from "@/components/kyra";
import { AuthField } from "@/pages/Auth/components/form/auth-field";
import { ACTION_OPTIONS, CONDITION_OPERATORS, TRIGGER_OPTIONS } from "../../constants/automation.constants";
import { useAutomationStore, type AutomationAction, type AutomationDraft } from "../../store/automation.store";
import { ACTION_CONFIG_FIELDS } from "./ChooseactionsStep";
import { StepFooter, StepTitle } from "./SelecttriggerStep";

interface ReviewStepProps {
  draft: AutomationDraft;
  onBack: () => void;
  onSave: (value: { name: string; status: "published" | "draft" }) => void;
  loading?: boolean;
  isEditing?: boolean;
}

const Block = ({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) => (
  <div className="rounded-xl border border-[var(--ky-border)] bg-[var(--ky-bg-surface-sunken)] p-4">
    <p className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--ky-text-secondary)] [&_svg]:size-3.5">
      {icon} {title}
    </p>
    {children}
  </div>
);

const ReviewStep: React.FC<ReviewStepProps> = ({ draft, onBack, onSave, loading, isEditing }) => {
  const labels = useAutomationStore((s) => s.optionLabels);
  const [name, setName] = useState(draft.name || "");
  const [error, setError] = useState("");
  const [pressed, setPressed] = useState<"draft" | "published" | null>(null);

  useEffect(() => {
    if (draft.name) setName(draft.name);
  }, [draft.name]);

  const nameOf = (value: string) => labels[value] ?? value;
  const operator = (op: string) => CONDITION_OPERATORS.find((o) => o.value === op)?.label.toLowerCase() ?? op;
  const describe = (action: AutomationAction) =>
    (ACTION_CONFIG_FIELDS[action.type] ?? [])
      .map((field) => {
        const raw = action.config[field.key];
        if (!raw) return "";
        const value = field.options?.find((o) => o.value === raw)?.label ?? nameOf(raw);
        return field.key === "dueType" && raw === "custom" && action.config.dueDate ? `due ${new Date(action.config.dueDate).toLocaleDateString()}` : `${field.label.toLowerCase()}: ${value}`;
      })
      .filter(Boolean)
      .join(" · ");

  const save = (status: "draft" | "published") => {
    const trimmed = name.trim();
    if (!trimmed) return setError("Give the automation a name.");
    if (trimmed.length > 100) return setError("Keep the name under 100 characters.");
    setPressed(status);
    onSave({ name: trimmed, status });
  };

  return (
    <div>
      <StepTitle title="Review and save" description={isEditing ? "Check the changes, then save." : "Publish to start running it now, or keep it as a draft."} />

      <AuthField
        id="automation-name"
        icon={<Workflow />}
        label="Automation name"
        requirement="required"
        value={name}
        maxLength={100}
        placeholder="e.g. Assign Facebook leads"
        error={error}
        onChange={(e) => {
          setName(e.target.value);
          setError("");
        }}
      />

      <div className="mt-4 grid gap-3">
        <Block icon={<Zap />} title="When">
          <p className="text-sm font-medium text-[var(--ky-text)]">{TRIGGER_OPTIONS.find((t) => t.value === draft.trigger)?.label ?? draft.trigger}</p>
        </Block>

        <Block icon={<Filter />} title="Only if">
          {draft.conditions.length === 0 ? (
            <p className="text-sm text-[var(--ky-text-secondary)]">Always (no conditions)</p>
          ) : (
            <ul className="space-y-1 text-sm text-[var(--ky-text)]">
              {draft.conditions.map((c, i) => (
                <li key={i}>
                  {i > 0 && <span className="text-[var(--ky-text-secondary)]">and </span>}
                  <span className="font-medium">{c.field}</span> <span className="text-[var(--ky-text-secondary)]">{operator(c.operator)}</span>{" "}
                  {c.values.length > 0 && <span className="font-medium text-[var(--ky-primary-text)]">{c.values.map(nameOf).join(", ")}</span>}
                </li>
              ))}
            </ul>
          )}
        </Block>

        <Block icon={<ArrowRight />} title="Then">
          <ol className="space-y-1.5 text-sm">
            {draft.actions.map((action, i) => (
              <li key={i} className="flex gap-2">
                <span className="grid size-5 shrink-0 place-items-center rounded-full bg-[var(--ky-primary-subtle)] text-[11px] font-semibold text-[var(--ky-primary-text)]">{i + 1}</span>
                <span className="min-w-0">
                  <span className="font-medium text-[var(--ky-text)]">{ACTION_OPTIONS.find((a) => a.value === action.type)?.label ?? action.type}</span>
                  {describe(action) && <span className="block text-xs text-[var(--ky-text-secondary)]">{describe(action)}</span>}
                </span>
              </li>
            ))}
          </ol>
        </Block>
      </div>

      <StepFooter onBack={onBack}>
        <KyraButton variant="secondary" onClick={() => save("draft")} disabled={loading && pressed !== "draft"} loading={loading && pressed === "draft"} loadingText="Saving…">
          Save as draft
        </KyraButton>
        <KyraButton onClick={() => save("published")} disabled={loading && pressed !== "published"} loading={loading && pressed === "published"} loadingText="Saving…">
          <Send className="size-4" aria-hidden /> {isEditing ? "Save and publish" : "Publish"}
        </KyraButton>
      </StepFooter>
    </div>
  );
};

export default ReviewStep;
