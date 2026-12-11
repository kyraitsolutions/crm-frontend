import { ArrowRight, Filter, Plus, Trash2, X } from "lucide-react";
import React, { useEffect, useState } from "react";

import { KyraButton, KyraCheckbox, KyraSelectField, kyraButtonClass, kyraInputClass } from "@/components/kyra";
import { cn } from "@/lib/utils";
import { useTeamsStore } from "@/stores/team.store";
import { CONDITION_FIELDS_VALUES, CONDITION_OPERATORS, TRIGGER_CONDITIONS_FIELDS, TRIGGER_OPTIONS } from "../../constants/automation.constants";
import { useAutomationStore, type AutomationCondition, type TriggerType } from "../../store/automation.store";
import { useConfigurationStore } from "../../store/configuration.store";
import { loadFieldData, type FieldOption } from "../../utils/loadFieldData";
import { StepFooter, StepTitle } from "./SelecttriggerStep";

interface SetConditionStepProps {
  trigger: TriggerType | null;
  conditions: AutomationCondition[];
  onChange: (conditions: AutomationCondition[]) => void;
  onBack: () => void;
  onNext: () => void;
}

export const NEEDS_VALUES = new Set(["equals", "not_equals", "contains", "not_contains"]);
const OPERATOR_OPTIONS = CONDITION_OPERATORS.map((o) => ({ value: o.value, label: o.label }));

/** A condition is complete when it has a field, an operator and (when needed) a value. */
export const conditionComplete = (c: AutomationCondition) => !!c.field && !!c.operator && (!NEEDS_VALUES.has(c.operator) || c.values.length > 0);

const SetConditionStep: React.FC<SetConditionStepProps> = ({ trigger, conditions, onChange, onBack, onNext }) => {
  const getConfigurationByType = useConfigurationStore((s) => s.getConfigurationByType);
  const getTeams = useTeamsStore((s) => s.getTeams);
  const rememberLabels = useAutomationStore((s) => s.rememberLabels);
  const [optionsMap, setOptionsMap] = useState<Record<string, FieldOption[]>>({});
  const [showErrors, setShowErrors] = useState(false);

  const availableFields = trigger ? TRIGGER_CONDITIONS_FIELDS[trigger] : [];
  const triggerMeta = TRIGGER_OPTIONS.find((t) => t.value === trigger);

  const loadOptions = async (field: string) => {
    if (!field || optionsMap[field]) return;
    try {
      const options = await loadFieldData(field, { getConfigurationsByType: getConfigurationByType, getUsers: getTeams });
      rememberLabels(options);
      setOptionsMap((prev) => ({ ...prev, [field]: options }));
    } catch {
      setOptionsMap((prev) => ({ ...prev, [field]: [] }));
    }
  };

  useEffect(() => {
    // Options for conditions already there (editing) and for the first field.
    void Promise.all([...new Set([...conditions.map((c) => c.field), availableFields[0]].filter(Boolean))].map(loadOptions));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trigger]);

  const update = (index: number, patch: Partial<AutomationCondition>) => onChange(conditions.map((c, i) => (i === index ? { ...c, ...patch } : c)));
  const add = () => onChange([...conditions, { field: availableFields[0] || "", operator: CONDITION_OPERATORS[0].value, values: [] }]);
  const remove = (index: number) => onChange(conditions.filter((_, i) => i !== index));

  const complete = conditions.every(conditionComplete);

  return (
    <div>
      <StepTitle title="Add conditions (optional)" description={`Only run for some ${triggerMeta ? `“${triggerMeta.label.toLowerCase()}” events` : "events"}. With no conditions it runs every time.`} />

      {conditions.length === 0 ? (
        <div className="flex flex-col items-center rounded-xl border border-dashed border-[var(--ky-border-strong)] px-6 py-8 text-center">
          <Filter className="size-5 text-[var(--ky-text-secondary)]" aria-hidden />
          <p className="mt-2 text-sm text-[var(--ky-text-secondary)]">No conditions: this automation runs every time.</p>
          {availableFields.length > 0 && (
            <KyraButton variant="secondary" size="sm" onClick={add} className="mt-4">
              <Plus className="size-4" aria-hidden /> Add a condition
            </KyraButton>
          )}
        </div>
      ) : (
        <ol className="space-y-3">
          {conditions.map((condition, index) => {
            const config = CONDITION_FIELDS_VALUES[condition.field as keyof typeof CONDITION_FIELDS_VALUES];
            const isText = config?.type === "text";
            const options = optionsMap[condition.field] ?? [];
            const missing = showErrors && !conditionComplete(condition);
            return (
              <li key={index} className={cn("rounded-xl border bg-[var(--ky-bg-surface-sunken)] p-4", missing ? "border-[var(--ky-danger)]" : "border-[var(--ky-border)]")}>
                <div className="mb-3 flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[var(--ky-text-secondary)]">{index === 0 ? "Only if" : "And"}</span>
                  <button type="button" onClick={() => remove(index)} className={kyraButtonClass({ variant: "ghost", size: "icon-sm", className: "text-[var(--ky-text-secondary)] hover:bg-[var(--ky-danger-bg)] hover:text-[var(--ky-danger)]" })} aria-label={`Remove condition ${index + 1}`} title="Remove">
                    <Trash2 className="size-4" aria-hidden />
                  </button>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <KyraSelectField
                    id={`condition-${index}-field`}
                    label="Field"
                    options={availableFields.map((f) => ({ value: f, label: f }))}
                    value={condition.field}
                    onValueChange={(field) => {
                      update(index, { field, values: [] });
                      void loadOptions(field);
                    }}
                  />
                  <KyraSelectField
                    id={`condition-${index}-operator`}
                    label="Rule"
                    options={OPERATOR_OPTIONS}
                    value={condition.operator}
                    onValueChange={(operator) => update(index, { operator, values: NEEDS_VALUES.has(operator) ? condition.values : [] })}
                  />
                </div>

                {NEEDS_VALUES.has(condition.operator) && (
                  <div className="mt-3">
                    <p className="mb-1.5 text-sm font-medium text-[var(--ky-text)]">Value</p>
                    {isText ? (
                      <TextValues id={`condition-${index}-value`} values={condition.values} onChange={(values) => update(index, { values })} />
                    ) : options.length === 0 ? (
                      <p className="text-xs text-[var(--ky-text-secondary)]">{optionsMap[condition.field] ? "Nothing to choose from yet." : "Loading choices…"}</p>
                    ) : (
                      <ValueChecklist id={`condition-${index}`} options={options} values={condition.values} onChange={(values) => update(index, { values })} />
                    )}
                    {missing && <p className="mt-1.5 text-xs text-ky-danger">Choose at least one value.</p>}
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      )}

      {conditions.length > 0 && availableFields.length > 0 && (
        <KyraButton variant="ghost" size="sm" onClick={add} className="mt-3">
          <Plus className="size-4" aria-hidden /> Add another condition
        </KyraButton>
      )}

      <StepFooter onBack={onBack}>
        <KyraButton
          onClick={() => {
            if (!complete) return setShowErrors(true);
            onNext();
          }}
        >
          Next <ArrowRight className="size-4" aria-hidden />
        </KyraButton>
      </StepFooter>
    </div>
  );
};

function ValueChecklist({ id, options, values, onChange }: { id: string; options: FieldOption[]; values: string[]; onChange: (values: string[]) => void }) {
  const all = options.length > 1 && options.every((o) => values.includes(o.key));
  return (
    <div className="rounded-xl border border-[var(--ky-border)] bg-[var(--ky-bg-surface)] p-3">
      {options.length > 1 && (
        <div className="mb-2 border-b border-[var(--ky-border)] pb-2">
          <KyraCheckbox id={`${id}-all`} checked={all} onCheckedChange={(on) => onChange(on ? options.map((o) => o.key) : [])} label={<span className="font-medium">All</span>} />
        </div>
      )}
      <div className="grid gap-2 sm:grid-cols-2">
        {options.map((option) => (
          <KyraCheckbox
            key={option.key}
            id={`${id}-${option.key}`}
            checked={values.includes(option.key)}
            onCheckedChange={(on) => onChange(on ? [...values, option.key] : values.filter((v) => v !== option.key))}
            label={option.label}
          />
        ))}
      </div>
    </div>
  );
}

function TextValues({ id, values, onChange }: { id: string; values: string[]; onChange: (values: string[]) => void }) {
  const [text, setText] = useState("");
  const add = () => {
    const next = text.trim();
    if (next && !values.includes(next)) onChange([...values, next]);
    setText("");
  };
  return (
    <div>
      <div className="flex gap-2">
        <input
          id={id}
          value={text}
          maxLength={100}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== "Enter") return;
            e.preventDefault();
            add();
          }}
          placeholder="Type a value, then press Enter"
          aria-label="Value"
          className={kyraInputClass}
        />
        <KyraButton variant="secondary" onClick={add} disabled={!text.trim()}>
          Add
        </KyraButton>
      </div>
      {values.length > 0 && (
        <ul className="mt-2 flex flex-wrap gap-1.5" aria-label="Values">
          {values.map((value) => (
            <li key={value} className="inline-flex items-center gap-1 rounded-full border border-[var(--ky-border)] bg-[var(--ky-bg-surface)] py-0.5 pl-2.5 pr-1 text-xs text-[var(--ky-text)]">
              {value}
              <button type="button" onClick={() => onChange(values.filter((v) => v !== value))} className="grid size-5 place-items-center rounded-full text-[var(--ky-text-secondary)] hover:bg-[var(--ky-danger-bg)] hover:text-[var(--ky-danger)]" aria-label={`Remove ${value}`}>
                <X className="size-3" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default SetConditionStep;
