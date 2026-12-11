import { ArrowRight, Plus, Trash2 } from "lucide-react";
import React, { useEffect, useMemo, useState } from "react";

import { KyraButton, KyraDateTimeField, KyraFieldLabel, KyraSelectField, kyraButtonClass, kyraInputClass, parseLocalDateTime, toLocalDate } from "@/components/kyra";
import { cn } from "@/lib/utils";
import { useTeamsStore } from "@/stores/team.store";
import { actionsForTrigger } from "../../constants/automation.constants";
import { useAutomationStore, type ActionType, type AutomationAction, type TriggerType } from "../../store/automation.store";
import { useConfigurationStore } from "../../store/configuration.store";
import { StepFooter, StepTitle } from "./SelecttriggerStep";

interface ChooseActionsStepProps {
  trigger: TriggerType | null;
  actions: AutomationAction[];
  onChange: (actions: AutomationAction[]) => void;
  onBack: () => void;
  onNext: () => void;
}

type TField = { label: string; key: string; type: "text" | "textarea" | "users" | "lead_stages" | "select"; placeholder?: string; options?: { label: string; value: string }[]; required?: boolean };

export const ACTION_CONFIG_FIELDS: Record<ActionType, TField[]> = {
  assign_lead_to_user: [{ label: "Assign to", key: "user", type: "users", required: true }],
  update_lead_stage: [{ label: "Move to stage", key: "stage", type: "lead_stages", required: true }],
  add_lead_tag: [{ label: "Tag", key: "tag", type: "text", placeholder: "e.g. hot-lead", required: true }],
  create_task: [
    { label: "Task title", key: "title", type: "text", placeholder: "Follow up with the lead", required: true },
    { label: "Description", key: "description", type: "textarea", placeholder: "What should be done" },
    {
      label: "Priority",
      key: "priority",
      type: "select",
      options: [
        { label: "Low", value: "low" },
        { label: "Medium", value: "medium" },
        { label: "High", value: "high" },
      ],
    },
    {
      label: "Due in",
      key: "dueType",
      type: "select",
      options: [
        { label: "1 day", value: "1" },
        { label: "3 days", value: "3" },
        { label: "7 days", value: "7" },
        { label: "14 days", value: "14" },
        { label: "Pick a date", value: "custom" },
      ],
    },
    { label: "Assign to", key: "assignedTo", type: "users" },
  ],
  send_notification: [
    {
      label: "Notify",
      key: "target",
      type: "select",
      required: true,
      options: [
        { label: "Account inbox", value: "account" },
        { label: "Lead owner", value: "lead_owner" },
      ],
    },
  ],
};

/** The first required field of this action that is still empty, if any. */
export const missingField = (action: AutomationAction) => ACTION_CONFIG_FIELDS[action.type]?.find((f) => f.required && !String(action.config[f.key] ?? "").trim());

const ChooseActionsStep: React.FC<ChooseActionsStepProps> = ({ trigger, actions, onChange, onBack, onNext }) => {
  const getTeams = useTeamsStore((s) => s.getTeams);
  const getConfigurationByType = useConfigurationStore((s) => s.getConfigurationByType);
  const rememberLabels = useAutomationStore((s) => s.rememberLabels);
  const available = useMemo(() => actionsForTrigger(trigger), [trigger]);
  const defaultType = available[0]?.value || "create_task";
  const [users, setUsers] = useState<{ value: string; label: string }[] | null>(null);
  const [stages, setStages] = useState<{ value: string; label: string }[] | null>(null);
  const [showErrors, setShowErrors] = useState(false);

  useEffect(() => {
    void (async () => {
      const [team, values] = await Promise.allSettled([getTeams(), getConfigurationByType("lead-status")]);
      const people = (team.status === "fulfilled" ? team.value || [] : []).map((u: { userProfile?: { firstName?: string; lastName?: string }; email?: string; userId?: string; id?: string }) => ({
        value: String(u.userId || u.id),
        label: `${u.userProfile?.firstName || ""} ${u.userProfile?.lastName || ""}`.trim() || u.email || "Teammate",
      }));
      const list = (values.status === "fulfilled" ? values.value : []).map((item) => ({ value: String(item.key), label: String(item.label || item.key) }));
      setUsers(people);
      setStages(list);
      rememberLabels([...people, ...list].map((o) => ({ key: o.value, label: o.label })));
    })();
    // Actions that don't fit this trigger are dropped; start with one.
    const allowed = new Set(available.map((a) => a.value));
    const cleaned = actions.filter((a) => allowed.has(a.type));
    if (!cleaned.length) onChange([{ type: defaultType, config: {} }]);
    else if (cleaned.length !== actions.length) onChange(cleaned);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trigger]);

  const update = (index: number, config: Record<string, string>) => onChange(actions.map((a, i) => (i === index ? { ...a, config } : a)));
  const setField = (index: number, key: string, value: string) => {
    const config = { ...actions[index].config, [key]: value };
    // "Due in N days" also stores the date it works out to; "Pick a date" waits for one.
    if (key === "dueType" && value !== "custom") {
      const due = new Date();
      due.setDate(due.getDate() + Number(value));
      config.dueDate = due.toISOString();
    }
    if (key === "dueType" && value === "custom") delete config.dueDate;
    update(index, config);
  };

  const complete = actions.length > 0 && actions.every((a) => !missingField(a));

  const renderField = (field: TField, action: AutomationAction, index: number) => {
    const id = `action-${index}-${field.key}`;
    const value = action.config[field.key] || "";
    const requirement = field.required ? "required" : "optional";
    const error = showErrors && field.required && !value.trim() ? `Fill in ${field.label.toLowerCase()}.` : undefined;
    switch (field.type) {
      case "text":
      case "textarea":
        return (
          <div className={cn("grid gap-1.5", field.type === "textarea" && "sm:col-span-2")}>
            <KyraFieldLabel htmlFor={id} label={field.label} requirement={requirement} />
            {field.type === "text" ? (
              <input id={id} value={value} maxLength={200} placeholder={field.placeholder} aria-invalid={!!error || undefined} onChange={(e) => setField(index, field.key, e.target.value)} className={kyraInputClass} />
            ) : (
              <textarea id={id} value={value} maxLength={1000} rows={3} placeholder={field.placeholder} onChange={(e) => setField(index, field.key, e.target.value)} className={cn(kyraInputClass, "h-auto min-h-20 resize-y py-2")} />
            )}
            {error && <p className="text-xs text-ky-danger">{error}</p>}
          </div>
        );
      default: {
        const options = field.type === "users" ? users : field.type === "lead_stages" ? stages : (field.options ?? []);
        return (
          <KyraSelectField
            id={id}
            label={field.label}
            requirement={requirement}
            options={options ?? []}
            value={value}
            onValueChange={(next) => setField(index, field.key, next)}
            placeholder={options === null ? "Loading…" : field.type === "users" ? "Choose a teammate" : field.type === "lead_stages" ? "Choose a stage" : `Choose ${field.label.toLowerCase()}`}
            emptyText={field.type === "users" ? "No teammates yet." : "Nothing to choose from."}
            disabled={options === null}
            error={error}
          />
        );
      }
    }
  };

  return (
    <div>
      <StepTitle title="Choose actions" description="What happens, in this order, each time the automation runs." />

      <ol className="space-y-3">
        {actions.map((action, index) => (
          <li key={index} className={cn("rounded-xl border bg-[var(--ky-bg-surface-sunken)] p-4", showErrors && missingField(action) ? "border-[var(--ky-danger)]" : "border-[var(--ky-border)]")}>
            <div className="mb-3 flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-[var(--ky-text-secondary)]">{index === 0 ? "Then" : "And then"}</span>
              {actions.length > 1 && (
                <button type="button" onClick={() => onChange(actions.filter((_, i) => i !== index))} className={kyraButtonClass({ variant: "ghost", size: "icon-sm", className: "text-[var(--ky-text-secondary)] hover:bg-[var(--ky-danger-bg)] hover:text-[var(--ky-danger)]" })} aria-label={`Remove action ${index + 1}`} title="Remove">
                  <Trash2 className="size-4" aria-hidden />
                </button>
              )}
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <KyraSelectField
                  id={`action-${index}-type`}
                  label="Action"
                  options={available.map((a) => ({ value: a.value, label: a.label, hint: a.description }))}
                  value={action.type}
                  onValueChange={(type) => onChange(actions.map((a, i) => (i === index ? { type: type as ActionType, config: {} } : a)))}
                />
              </div>
              {(ACTION_CONFIG_FIELDS[action.type] ?? []).map((field) => (
                <React.Fragment key={field.key}>
                  {renderField(field, action, index)}
                  {field.key === "dueType" && action.config.dueType === "custom" && (
                    <KyraDateTimeField
                      label="Due date"
                      showTime={false}
                      value={parseLocalDateTime(action.config.dueDate)}
                      min={new Date()}
                      onChange={(date) => setField(index, "dueDate", toLocalDate(date))}
                    />
                  )}
                </React.Fragment>
              ))}
            </div>
          </li>
        ))}
      </ol>

      {actions.length < 10 && (
        <KyraButton variant="ghost" size="sm" onClick={() => onChange([...actions, { type: defaultType, config: {} }])} className="mt-3">
          <Plus className="size-4" aria-hidden /> Add another action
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

export default ChooseActionsStep;
