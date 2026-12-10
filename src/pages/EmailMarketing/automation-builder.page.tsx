import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  CirclePause,
  CirclePlay,
  Clock,
  GitBranch,
  Lock,
  Mail,
  Plus,
  Save,
  Trash2,
  Workflow,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { enqueueSnackbar } from "notistack";
import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";

import { RichEmailEditor } from "@/components/email/editor/rich-email-editor";
import { KyraButton, KyraSelectField } from "@/components/kyra";
import { FeatureGate } from "@/components/subscription/FeatureGate";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { FEATURE } from "@/constants/subscription.constant";
import { cn } from "@/lib/utils";
import { PERMISSIONS, hasPermission } from "@/rbac";
import { useAuthStore } from "@/stores";
import { useAccountAccessStore } from "@/stores/account-access.store";
import type { ApiError } from "@/types";

import { triggerText } from "./automations.page";
import { emailPaths } from "./email-paths";
import { emailPlusApi, type TAutomation, type TAutomationStep, type TAutomationTrigger, type TEmailGroup } from "./services/email-plus.api";
import { CARD, CARD_TITLE, EmailPage, ErrorBanner, INPUT, MUTED, PageHeader, Pill, Skeleton, num } from "./ui/email-ui";

type TDraft = Pick<TAutomation, "name" | "trigger" | "steps">;
const toast = (m: string, v: "success" | "error" | "info" = "success") => enqueueSnackbar(m, { variant: v });
const uid = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`);

const STEP_META: Record<TAutomationStep["type"], { label: string; icon: LucideIcon; tint: string }> = {
  wait: { label: "Wait", icon: Clock, tint: "bg-amber-500/15 text-amber-600 dark:text-amber-400" },
  condition: { label: "Condition", icon: GitBranch, tint: "bg-violet-500/15 text-violet-600 dark:text-violet-400" },
  send: { label: "Send email", icon: Mail, tint: "bg-sky-500/15 text-sky-600 dark:text-sky-400" },
};
const CONDITIONS = [
  { value: "opened_previous", label: "Opened the previous email" },
  { value: "not_opened_previous", label: "Didn't open the previous email" },
  { value: "clicked_previous", label: "Clicked a link in the previous email" },
];
const UNITS = [
  { value: "minutes", label: "Minutes" },
  { value: "hours", label: "Hours" },
  { value: "days", label: "Days" },
];
const TRIGGERS = [
  { value: "group_joined", label: "Someone joins a group" },
  { value: "lead_created", label: "A new lead is created" },
  { value: "contact_created", label: "A new contact is created" },
];

function recipe(key: string | null): TDraft {
  const send = (subject: string, html: string): TAutomationStep => ({ id: uid(), type: "send", subject, html });
  if (key === "welcome")
    return {
      name: "Welcome series",
      trigger: { type: "group_joined" },
      steps: [
        send("Welcome, {{firstName}}!", "<p>Hi {{firstName}},</p><p>Thanks for joining us. Here's what you can expect from {{organizationName}}…</p>"),
        { id: uid(), type: "wait", amount: 2, unit: "days" },
        { id: uid(), type: "condition", condition: "not_opened_previous" },
        send("Did you see this, {{firstName}}?", "<p>Hi {{firstName}},</p><p>Just making sure our welcome email reached you…</p>"),
      ],
    };
  if (key === "lead")
    return {
      name: "New lead follow-up",
      trigger: { type: "lead_created" },
      steps: [{ id: uid(), type: "wait", amount: 1, unit: "hours" }, send("Thanks for your interest, {{firstName}}", "<p>Hi {{firstName}},</p><p>Thanks for reaching out to {{organizationName}}. How can we help?</p>")],
    };
  return { name: "", trigger: { type: "group_joined" }, steps: [] };
}

function describe(step: TAutomationStep) {
  if (step.type === "wait") return `Wait ${step.amount ?? 1} ${step.unit ?? "days"}`;
  if (step.type === "condition") return `Only if: ${CONDITIONS.find((c) => c.value === step.condition)?.label.toLowerCase() ?? "pick a condition"}`;
  return step.subject?.trim() || "No subject yet";
}

/** Build or edit an automation: a trigger, then Wait / Condition / Send email steps. */
export default function AutomationBuilderPage() {
  const { automationId } = useParams();
  const isNew = !automationId || automationId === "new";
  const accountId = useAuthStore((s) => s.accountId) ?? "";
  const permissions = useAccountAccessStore((s) => s.permissions) ?? [];
  const can = (p: string) => hasPermission(permissions, p);
  const paths = emailPaths(accountId);
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [saved, setSaved] = useState<TAutomation | null>(null);
  const [draft, setDraft] = useState<TDraft>(() => recipe(params.get("recipe")));
  const [selected, setSelected] = useState<string | null>(null);
  const [groups, setGroups] = useState<TEmailGroup[] | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "error">(isNew ? "ready" : "loading");
  const [busy, setBusy] = useState<"" | "save" | "publish" | "pause" | "delete">("");
  const [dirty, setDirty] = useState(isNew && !!params.get("recipe"));
  const [problem, setProblem] = useState("");

  const live = saved?.status === "active";
  const update = (patch: Partial<TDraft>) => {
    setDraft((d) => ({ ...d, ...patch }));
    setDirty(true);
    setProblem("");
  };
  const setStep = (id: string, patch: Partial<TAutomationStep>) => update({ steps: draft.steps.map((s) => (s.id === id ? { ...s, ...patch } : s)) });

  const load = useCallback(async () => {
    if (isNew || !accountId) return;
    setState("loading");
    try {
      const a = (await emailPlusApi.automation(accountId, automationId!)).data.doc;
      setSaved(a);
      setDraft({ name: a.name, trigger: a.trigger, steps: a.steps });
      setState("ready");
    } catch {
      setState("error");
    }
  }, [accountId, automationId, isNew]);
  useEffect(() => {
    void load();
  }, [load]);
  useEffect(() => {
    if (!accountId) return;
    emailPlusApi
      .groups(accountId)
      .then((r) => setGroups(r.data.docs ?? []))
      .catch(() => setGroups([]));
  }, [accountId]);

  const save = async (quiet = false): Promise<string | null> => {
    if (draft.name.trim().length < 2) {
      setProblem("Give the automation a name (at least 2 characters).");
      document.getElementById("ab-name")?.focus();
      return null;
    }
    if (draft.trigger.type === "group_joined" && !draft.trigger.groupId) {
      setProblem("Pick the group that starts this automation.");
      setSelected("trigger");
      return null;
    }
    setBusy("save");
    try {
      const body = { name: draft.name.trim(), trigger: draft.trigger, ...(live ? {} : { steps: draft.steps }) };
      const a = saved ? (await emailPlusApi.updateAutomation(accountId, saved.id, body)).data.doc : (await emailPlusApi.createAutomation(accountId, { ...body, steps: draft.steps })).data.doc;
      setSaved(a);
      setDirty(false);
      if (!saved) navigate(paths.automation(a.id), { replace: true });
      if (!quiet) toast("Saved");
      return a.id;
    } catch (e) {
      setProblem((e as ApiError)?.message || "Couldn't save.");
      return null;
    } finally {
      setBusy("");
    }
  };

  const publish = async () => {
    const id = dirty || !saved ? await save(true) : saved.id;
    if (!id) return;
    setBusy("publish");
    try {
      setSaved((await emailPlusApi.publishAutomation(accountId, id)).data.doc);
      toast("Live. New people who match the trigger start from now.");
    } catch (e) {
      setProblem((e as ApiError)?.message || "Couldn't publish.");
    } finally {
      setBusy("");
    }
  };

  const pause = async () => {
    if (!saved) return;
    setBusy("pause");
    try {
      setSaved((await emailPlusApi.pauseAutomation(accountId, saved.id)).data.doc);
      toast("Paused. People already in it wait where they are.", "info");
    } catch (e) {
      toast((e as ApiError)?.message || "Couldn't pause.", "error");
    } finally {
      setBusy("");
    }
  };

  const remove = async () => {
    if (!saved || !window.confirm(`Delete “${saved.name}”? People in it stop getting its emails.`)) return;
    setBusy("delete");
    try {
      await emailPlusApi.deleteAutomation(accountId, saved.id);
      toast("Automation deleted");
      navigate(paths.automations);
    } catch (e) {
      toast((e as ApiError)?.message || "Couldn't delete it.", "error");
      setBusy("");
    }
  };

  const insert = (at: number, type: TAutomationStep["type"]) => {
    const step: TAutomationStep =
      type === "wait" ? { id: uid(), type, amount: 1, unit: "days" } : type === "condition" ? { id: uid(), type, condition: "not_opened_previous" } : { id: uid(), type, subject: "", html: "" };
    const steps = [...draft.steps];
    steps.splice(at, 0, step);
    update({ steps });
    setSelected(step.id);
  };
  const move = (i: number, by: -1 | 1) => {
    const steps = [...draft.steps];
    const [s] = steps.splice(i, 1);
    steps.splice(i + by, 0, s);
    update({ steps });
  };

  if (state === "loading") {
    return (
      <EmailPage>
        <Skeleton className="h-10 w-72" />
        <Skeleton className="mt-6 h-96" />
      </EmailPage>
    );
  }
  if (state === "error") {
    return (
      <EmailPage>
        <ErrorBanner text="Couldn't load this automation." onRetry={load} />
      </EmailPage>
    );
  }

  const selectedStep = draft.steps.find((s) => s.id === selected) ?? null;
  const status = saved?.status ?? "draft";

  return (
    <FeatureGate feature={FEATURE.EMAIL_MARKETING}>
      <EmailPage>
        <PageHeader
          title={draft.name || "New automation"}
          icon={Workflow}
          eyebrow="Automation"
          description={
            <span className="flex flex-wrap items-center gap-2">
              <Pill tone={status === "active" ? "success" : status === "paused" ? "warning" : "neutral"}>{status === "active" ? "Live" : status === "paused" ? "Paused" : "Draft"}</Pill>
              {dirty && <span>Unsaved changes</span>}
            </span>
          }
          back={
            <Link to={paths.automations} className={cn("mb-3 inline-flex items-center gap-1.5 text-xs font-medium hover:text-[var(--ky-text)]", MUTED)}>
              <ArrowLeft className="size-3.5" aria-hidden /> Automations
            </Link>
          }
          actions={
            <>
              {saved && can(PERMISSIONS.EMAIL_MARKETING.DELETE) && (
                <KyraButton variant="ghost" size="icon" aria-label="Delete automation" onClick={() => void remove()} disabled={!!busy}>
                  <Trash2 aria-hidden />
                </KyraButton>
              )}
              <KyraButton variant="secondary" onClick={() => void save()} loading={busy === "save"} loadingText="Saving…" disabled={!!busy && busy !== "save"}>
                <Save aria-hidden /> Save
              </KyraButton>
              {live ? (
                <KyraButton variant="secondary" onClick={() => void pause()} loading={busy === "pause"} loadingText="Pausing…">
                  <CirclePause aria-hidden /> Pause
                </KyraButton>
              ) : (
                can(PERMISSIONS.EMAIL_MARKETING.SEND) && (
                  <KyraButton onClick={() => void publish()} loading={busy === "publish"} loadingText="Publishing…">
                    <CirclePlay aria-hidden /> {status === "paused" ? "Resume" : "Publish"}
                  </KyraButton>
                )
              )}
            </>
          }
        />

        {problem && (
          <p role="alert" className="mt-4 rounded-xl bg-[var(--ky-danger-bg)] px-4 py-3 text-sm text-[var(--ky-danger)]">
            {problem}
          </p>
        )}
        {live && (
          <p className="mt-4 flex items-center gap-2 rounded-xl bg-[var(--ky-bg-surface-sunken)] px-4 py-3 text-sm text-[var(--ky-text-secondary)]">
            <Lock className="size-4 shrink-0" aria-hidden /> Steps are locked while it's live. Pause it to change them; the name can change any time.
          </p>
        )}
        {saved && (
          <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {(
              [
                ["Started", saved.stats.enrolled],
                ["Emails sent", saved.stats.sent],
                ["Finished", saved.stats.completed],
                ["Stopped by a condition", saved.stats.stopped],
              ] as const
            ).map(([l, v]) => (
              <div key={l} className={cn(CARD, "p-4")}>
                <dt className={cn("text-xs", MUTED)}>{l}</dt>
                <dd className="mt-1 text-xl font-semibold tabular-nums text-[var(--ky-text)]">{num(v)}</dd>
              </div>
            ))}
          </dl>
        )}

        <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,420px)_minmax(0,1fr)]">
          {/* Flow */}
          <section aria-label="Steps" className="space-y-0">
            <div className={cn(CARD, "mb-4 p-4")}>
              <label htmlFor="ab-name" className="text-sm font-medium text-[var(--ky-text)]">
                Name
              </label>
              <input id="ab-name" value={draft.name} maxLength={80} onChange={(e) => update({ name: e.target.value })} placeholder="Welcome series" className={cn(INPUT, "mt-1.5")} />
            </div>

            <FlowNode icon={Zap} tint="bg-[var(--ky-primary-subtle)] text-[var(--ky-primary-text)]" title="Trigger" text={triggerText(draft, groups)} active={selected === "trigger"} onClick={() => setSelected("trigger")} />
            <Connector onAdd={live ? undefined : (t) => insert(0, t)} />
            {draft.steps.map((s, i) => {
              const meta = STEP_META[s.type];
              return (
                <div key={s.id}>
                  <FlowNode
                    icon={meta.icon}
                    tint={meta.tint}
                    title={`${i + 1}. ${meta.label}`}
                    text={describe(s)}
                    active={selected === s.id}
                    onClick={() => setSelected(s.id)}
                    tools={
                      !live && (
                        <span className="flex">
                          <KyraButton variant="ghost" size="icon-sm" className="size-8" aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)}>
                            <ArrowUp aria-hidden />
                          </KyraButton>
                          <KyraButton variant="ghost" size="icon-sm" className="size-8" aria-label="Move down" disabled={i === draft.steps.length - 1} onClick={() => move(i, 1)}>
                            <ArrowDown aria-hidden />
                          </KyraButton>
                          <KyraButton
                            variant="ghost"
                            size="icon-sm"
                            className="size-8 text-[var(--ky-danger)]"
                            aria-label="Remove step"
                            onClick={() => {
                              update({ steps: draft.steps.filter((x) => x.id !== s.id) });
                              if (selected === s.id) setSelected(null);
                            }}
                          >
                            <Trash2 aria-hidden />
                          </KyraButton>
                        </span>
                      )
                    }
                  />
                  <Connector onAdd={live ? undefined : (t) => insert(i + 1, t)} last={i === draft.steps.length - 1} />
                </div>
              );
            })}
            <div className={cn("rounded-xl border border-dashed border-[var(--ky-border)] p-3 text-center text-xs", MUTED)}>End — the person leaves the automation</div>
          </section>

          {/* Editor */}
          <section aria-label="Edit step" className={cn(CARD, "self-start p-5 sm:p-6 lg:sticky lg:top-6")}>
            {selected === "trigger" ? (
              <TriggerEditor trigger={draft.trigger} groups={groups} onChange={(trigger) => update({ trigger })} />
            ) : selectedStep ? (
              <StepEditor accountId={accountId} step={selectedStep} index={draft.steps.indexOf(selectedStep)} locked={live} onChange={(p) => setStep(selectedStep.id, p)} />
            ) : (
              <div className="py-10 text-center">
                <Workflow className="mx-auto size-6 text-[var(--ky-text-secondary)]" aria-hidden />
                <p className={cn("mt-2 text-sm", MUTED)}>Pick the trigger or a step to edit it. Use + between steps to add a wait, a condition or an email.</p>
              </div>
            )}
          </section>
        </div>
      </EmailPage>
    </FeatureGate>
  );
}

function FlowNode({ icon: Icon, tint, title, text, active, onClick, tools }: { icon: LucideIcon; tint: string; title: string; text: string; active: boolean; onClick: () => void; tools?: React.ReactNode }) {
  return (
    <div className={cn(CARD, "flex items-center gap-3 p-3 transition-colors", active ? "border-[var(--ky-brand-solid)] ring-1 ring-[var(--ky-brand-solid)]" : "hover:border-[var(--ky-border-strong)]")}>
      <button type="button" onClick={onClick} aria-pressed={active} className="flex min-w-0 flex-1 items-center gap-3 rounded-lg text-left outline-none focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]">
        <span className={cn("grid size-9 shrink-0 place-items-center rounded-lg", tint)}>
          <Icon className="size-4" aria-hidden />
        </span>
        <span className="min-w-0">
          <span className="block text-sm font-semibold text-[var(--ky-text)]">{title}</span>
          <span className={cn("block truncate text-xs", MUTED)}>{text}</span>
        </span>
      </button>
      {tools}
    </div>
  );
}

function Connector({ onAdd, last }: { onAdd?: (t: TAutomationStep["type"]) => void; last?: boolean }) {
  return (
    <div className="flex flex-col items-center py-1" aria-hidden={!onAdd}>
      <span className="h-3 w-px bg-[var(--ky-border-strong)]" />
      {onAdd ? (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <KyraButton variant="secondary" size="icon-sm" className="size-7 rounded-full" aria-label={last ? "Add a step at the end" : "Add a step here"}>
              <Plus aria-hidden />
            </KyraButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="center" className="w-52 border-[var(--ky-border)] bg-[var(--ky-bg-surface)] text-[var(--ky-text)]">
            {(Object.keys(STEP_META) as TAutomationStep["type"][]).map((t) => {
              const m = STEP_META[t];
              return (
                <DropdownMenuItem key={t} onSelect={() => onAdd(t)}>
                  <m.icon className="size-4" aria-hidden /> {m.label}
                </DropdownMenuItem>
              );
            })}
          </DropdownMenuContent>
        </DropdownMenu>
      ) : (
        <span className="size-1.5 rounded-full bg-[var(--ky-border-strong)]" />
      )}
      <span className="h-3 w-px bg-[var(--ky-border-strong)]" />
    </div>
  );
}

function TriggerEditor({ trigger, groups, onChange }: { trigger: TAutomationTrigger; groups: TEmailGroup[] | null; onChange: (t: TAutomationTrigger) => void }) {
  return (
    <div className="space-y-5">
      <h2 className={cn(CARD_TITLE, "flex items-center gap-2")}>
        <Zap className="size-4 text-[var(--ky-text-secondary)]" aria-hidden /> Trigger
      </h2>
      <KyraSelectField id="ab-trigger" label="Starts when" options={TRIGGERS} value={trigger.type} onValueChange={(v) => onChange({ type: v as TAutomationTrigger["type"], groupId: undefined })} />
      {trigger.type === "group_joined" && (
        <KyraSelectField
          id="ab-group"
          label="Group"
          options={(groups ?? []).map((g) => ({ label: `${g.name} (${num(g.memberCount)})`, value: g.id }))}
          value={trigger.groupId ?? ""}
          onValueChange={(v) => onChange({ ...trigger, groupId: v })}
          placeholder={groups?.length ? "Pick a group" : "Create a group first"}
          searchable
          hint="Starts for people added after it goes live, from any source (file, sheet, paste, contacts)."
        />
      )}
      {trigger.type !== "group_joined" && <p className={cn("text-sm", MUTED)}>Starts for each new {trigger.type === "lead_created" ? "lead" : "contact"} that has an email address.</p>}
    </div>
  );
}

function StepEditor({ accountId, step, index, locked, onChange }: { accountId: string; step: TAutomationStep; index: number; locked: boolean; onChange: (p: Partial<TAutomationStep>) => void }) {
  const meta = STEP_META[step.type];
  return (
    <fieldset disabled={locked} className="space-y-5">
      <legend className={cn(CARD_TITLE, "flex items-center gap-2")}>
        <meta.icon className="size-4 text-[var(--ky-text-secondary)]" aria-hidden /> Step {index + 1}: {meta.label}
      </legend>
      {step.type === "wait" && (
        <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] gap-3">
          <div className="space-y-1.5">
            <label htmlFor="ab-amount" className="text-sm font-medium text-[var(--ky-text)]">
              Wait for
            </label>
            <input id="ab-amount" type="number" min={1} max={2160} value={step.amount ?? 1} onChange={(e) => onChange({ amount: Math.max(1, Math.round(Number(e.target.value) || 1)) })} className={INPUT} />
          </div>
          <KyraSelectField id="ab-unit" label="Unit" options={UNITS} value={step.unit ?? "days"} onValueChange={(v) => onChange({ unit: v as TAutomationStep["unit"] })} hint="Up to 90 days." />
        </div>
      )}
      {step.type === "condition" && (
        <>
          <KyraSelectField id="ab-cond" label="Continue only if the person" options={CONDITIONS} value={step.condition ?? ""} onValueChange={(v) => onChange({ condition: v as TAutomationStep["condition"] })} />
          <p className={cn("text-sm", MUTED)}>If not, the automation ends for that person. Put a Wait before a condition so people have time to open the email.</p>
        </>
      )}
      {step.type === "send" && (
        <>
          <div className="space-y-1.5">
            <label htmlFor="ab-subject" className="text-sm font-medium text-[var(--ky-text)]">
              Subject
            </label>
            <input id="ab-subject" value={step.subject ?? ""} maxLength={250} onChange={(e) => onChange({ subject: e.target.value })} placeholder="Welcome, {{firstName}}!" className={INPUT} />
          </div>
          <RichEmailEditor key={step.id} value={step.html ?? ""} onChange={(html) => onChange({ html })} accountId={accountId} label={`Email for step ${index + 1}`} minHeight="min-h-72" />
          <p className={cn("text-xs", MUTED)}>Sent from your workspace sender with an unsubscribe link. People who unsubscribed or bounced are skipped.</p>
        </>
      )}
    </fieldset>
  );
}
