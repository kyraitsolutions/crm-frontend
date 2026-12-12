import { KyraButton, KyraCheckbox, KyraCombobox } from "@/components/kyra";
import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Trash2 } from "lucide-react";
import { SKILL_CONTACT_ATTRIBUTES } from "../../constants/skill-catalog.constant";
import type { TAiAgentSkillCollectField } from "../../types/ai-agent.type";
import { fieldHint, fieldLabel } from "../layout/StudioSection";

const emptyField = (): TAiAgentSkillCollectField => ({
  question: "",
  attribute: "",
  required: false,
});

const SkillCollectFields = ({
  fields,
  onChange,
}: {
  fields: TAiAgentSkillCollectField[];
  onChange: (fields: TAiAgentSkillCollectField[]) => void;
}) => {
  const [draft, setDraft] = useState<TAiAgentSkillCollectField>(emptyField());

  const addVariable = () => {
    if (!draft.question.trim() || !draft.attribute.trim()) return;
    onChange([...fields, { ...draft, question: draft.question.trim() }]);
    setDraft(emptyField());
  };

  return (
    <div className="space-y-3">
      <div>
        <p className={fieldLabel}>Questions to collect</p>
        <p className={`mt-1 ${fieldHint}`}>
          The agent asks each question and saves the answer to a contact attribute.
        </p>
      </div>

      <div className="grid gap-3 md:grid-cols-[1fr_220px]">
        <Input
          className="input-field"
          placeholder="Question to ask (e.g. What’s your monthly budget?)"
          value={draft.question}
          onChange={(e) => setDraft((prev) => ({ ...prev, question: e.target.value }))}
        />
        <KyraCombobox
          aria-label="Contact attribute"
          className="w-full"
          options={SKILL_CONTACT_ATTRIBUTES}
          placeholder="Select an attribute"
          value={draft.attribute || ""}
          onValueChange={(attribute) => setDraft((prev) => ({ ...prev, attribute }))}
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <KyraCheckbox
          id="skill-field-required"
          label="Required"
          checked={draft.required}
          onCheckedChange={(required) => setDraft((prev) => ({ ...prev, required }))}
        />
        <KyraButton
          type="button"
          variant="secondary"
          size="sm"
          disabled={!draft.question.trim() || !draft.attribute.trim()}
          onClick={addVariable}
        >
          + Add variable
        </KyraButton>
      </div>

      {fields.length ? (
        <div className="space-y-2">
          {fields.map((field, index) => (
            <div
              key={`${field.attribute}-${index}`}
              className="flex items-start justify-between gap-3 rounded-xl border border-[var(--ky-border)] bg-[var(--ky-bg-surface)] px-3 py-2"
            >
              <div className="min-w-0">
                <p className="text-xs text-[var(--ky-text)]">{field.question}</p>
                <p className="mt-0.5 text-[11px] text-[var(--ky-text-secondary)]">
                  {SKILL_CONTACT_ATTRIBUTES.find((item) => item.value === field.attribute)
                    ?.label || field.attribute}
                  {field.required ? " · required" : ""}
                </p>
              </div>
              <KyraButton
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={`Remove ${field.attribute || "field"}`}
                className="text-[var(--ky-text-secondary)] hover:text-[var(--ky-danger)]"
                onClick={() => onChange(fields.filter((_, i) => i !== index))}
              >
                <Trash2 className="size-4" />
              </KyraButton>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
};

export default SkillCollectFields;
