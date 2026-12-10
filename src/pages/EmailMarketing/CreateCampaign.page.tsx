import {
  ArrowLeft,
  ArrowRight,
  CalendarClock,
  Check,
  CircleAlert,
  CircleCheck,
  FileText,
  FlaskConical,
  LayoutTemplate,
  Mail,
  Monitor,
  Plus,
  Save,
  Send,
  Settings2,
  Smartphone,
  Users,
  UsersRound,
  type LucideIcon,
} from "lucide-react";
import { enqueueSnackbar } from "notistack";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";

import { EmailPreviewFrame, isDesignedHtml, RichEmailEditor } from "@/components/email/editor/rich-email-editor";
import { KyraButton, KyraDateTimeField, KyraSelectField } from "@/components/kyra";
import { FeatureGate } from "@/components/subscription/FeatureGate";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { FEATURE } from "@/constants/subscription.constant";
import { contactStatusOptions, sourceOptions } from "@/constants/dropdown.constant";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/stores";
import type { ApiError } from "@/types";

import { emailPaths } from "./email-paths";
import { emailMarketingService } from "./services/email-marketing.service";
import { emailPlusApi, type TEmailGroup } from "./services/email-plus.api";
import type { EmailCampaign, EmailTemplate } from "./types";
import { CARD, CARD_TITLE, DIALOG, EmailPage, ErrorBanner, INPUT, MUTED, PageHeader, Pill, Skeleton, Spinner, groupColor, num } from "./ui/email-ui";

type TStep = "setup" | "audience" | "content" | "review" | "send";
const STEPS: { key: TStep; label: string; icon: LucideIcon }[] = [
  { key: "setup", label: "Setup", icon: Settings2 },
  { key: "audience", label: "Audience", icon: Users },
  { key: "content", label: "Content", icon: FileText },
  { key: "review", label: "Review", icon: CircleCheck },
  { key: "send", label: "Send", icon: Send },
];
const KNOWN_TAGS = new Set(["name", "firstName", "lastName", "email", "companyName", "organizationName"]);
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type TAudience = { mode: "groups" | "filters" | "all"; groupIds: string[]; filters: { source?: string; status?: string } };
type TForm = { name: string; subject: string; previewText: string; fromName: string; fromEmail: string; replyTo: string; html: string; templateId?: string; audience: TAudience };
type TPreview = { audience: number; unique: number; eligible: number; excluded: number };

const toast = (message: string, variant: "success" | "error" | "info" | "warning" = "success") => enqueueSnackbar(message, { variant });
const errorText = (e: unknown, fallback: string) => (e as ApiError)?.message || fallback;

function audiencePayload(a: TAudience) {
  if (a.mode === "groups") return { mode: "groups", groupIds: a.groupIds, filters: {} };
  if (a.mode === "filters") {
    const filters: Record<string, string> = {};
    if (a.filters.source) filters.source = a.filters.source;
    if (a.filters.status) filters.status = a.filters.status;
    return { mode: Object.keys(filters).length ? "filters" : "all", filters };
  }
  return { mode: "all", filters: {} };
}

/** Create or edit a campaign in five steps: setup, audience, content, review, send. */
export default function CreateCampaignPage() {
  const accountId = useAuthStore((s) => s.accountId) ?? "";
  const workspace = useAuthStore((s) => s.accountName) ?? "";
  const paths = emailPaths(accountId);
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const draftId = params.get("draft");

  const [step, setStep] = useState<TStep>("setup");
  const [form, setForm] = useState<TForm>(() => ({
    name: "",
    subject: "",
    previewText: "",
    fromName: workspace,
    fromEmail: "",
    replyTo: "",
    html: "",
    audience: { mode: "groups", groupIds: params.get("group") ? [String(params.get("group"))] : [], filters: { status: "subscribed" } },
  }));
  const [errors, setErrors] = useState<Partial<Record<keyof TForm | "audience", string>>>({});
  const [loadState, setLoadState] = useState<"loading" | "ready" | "error">(draftId ? "loading" : "ready");
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [groups, setGroups] = useState<TEmailGroup[] | null>(null);
  const [templates, setTemplates] = useState<EmailTemplate[] | null>(null);
  const [preview, setPreview] = useState<TPreview | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const idRef = useRef<string | null>(draftId);

  const set = <K extends keyof TForm>(key: K, value: TForm[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
    setDirty(true);
  };
  const setAudience = (patch: Partial<TAudience>) => {
    setForm((f) => ({ ...f, audience: { ...f.audience, ...patch } }));
    setErrors((e) => ({ ...e, audience: undefined }));
    setDirty(true);
  };

  // Load the draft being edited.
  const loadDraft = useCallback(async () => {
    if (!draftId || !accountId) return;
    setLoadState("loading");
    try {
      const c = (await emailMarketingService.getCampaign(accountId, draftId)).data.doc as EmailCampaign;
      if (!["DRAFT", "SCHEDULED"].includes(c.status)) {
        navigate(paths.campaign(c.id), { replace: true });
        return;
      }
      const filters = (c.audience?.filters ?? {}) as TAudience["filters"];
      setForm({
        name: c.name ?? "",
        subject: c.subject ?? "",
        previewText: c.previewText ?? "",
        fromName: c.fromName ?? workspace,
        fromEmail: c.fromEmail ?? "",
        replyTo: c.replyTo ?? "",
        html: c.html ?? "",
        audience: {
          mode: c.audience?.mode === "groups" ? "groups" : c.audience?.mode === "filters" ? "filters" : c.audience?.mode === "all" ? "all" : "groups",
          groupIds: c.audience?.groupIds ?? [],
          filters: { source: filters.source, status: filters.status },
        },
      });
      idRef.current = c.id;
      setLoadState("ready");
    } catch {
      setLoadState("error");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftId, accountId]);
  useEffect(() => {
    void loadDraft();
  }, [loadDraft]);

  useEffect(() => {
    if (!accountId) return;
    emailPlusApi
      .groups(accountId)
      .then((r) => setGroups(r.data.docs ?? []))
      .catch(() => setGroups([]));
    emailMarketingService
      .templates(accountId)
      .then((r) => setTemplates((r.data.docs ?? []) as EmailTemplate[]))
      .catch(() => setTemplates([]));
  }, [accountId]);

  // "Use in a campaign" from the Templates page: start with that template's content.
  const templateParam = params.get("template");
  useEffect(() => {
    if (!templateParam || draftId || !templates) return;
    const t = templates.find((x) => String(x.id ?? x._id) === templateParam);
    if (t) {
      setForm((f) => ({ ...f, html: t.html, templateId: templateParam, subject: f.subject || t.subject, previewText: f.previewText || t.preheader || "", name: f.name || t.name }));
      setDirty(true);
    }
    const p = new URLSearchParams(params);
    p.delete("template");
    setParams(p, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [templateParam, templates]);

  // Live audience count.
  const audienceKey = JSON.stringify(audiencePayload(form.audience));
  useEffect(() => {
    if (!accountId) return;
    const a = form.audience;
    if (a.mode === "groups" && !a.groupIds.length) {
      setPreview({ audience: 0, unique: 0, eligible: 0, excluded: 0 });
      return;
    }
    let live = true;
    setPreviewing(true);
    const t = window.setTimeout(() => {
      emailMarketingService
        .previewAudience(accountId, audiencePayload(a))
        .then((r) => live && setPreview(r.data.doc as TPreview))
        .catch(() => live && setPreview(null))
        .finally(() => live && setPreviewing(false));
    }, 250);
    return () => {
      live = false;
      window.clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accountId, audienceKey]);

  // Leaving with unsaved changes.
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const validate = (upTo: TStep) => {
    const order = STEPS.findIndex((s) => s.key === upTo);
    const next: typeof errors = {};
    if (order >= 0) {
      if (!form.subject.trim()) next.subject = "Add a subject line.";
      if (!form.fromName.trim()) next.fromName = "Add the name people see the email from.";
      if (form.fromEmail.trim() && !EMAIL_RE.test(form.fromEmail.trim())) next.fromEmail = "Enter a valid email address.";
      if (form.replyTo.trim() && !EMAIL_RE.test(form.replyTo.trim())) next.replyTo = "Enter a valid email address.";
    }
    if (order >= 1 && form.audience.mode === "groups" && !form.audience.groupIds.length) next.audience = "Pick at least one group.";
    if (order >= 2 && !form.html.replace(/<[^>]*>|&nbsp;/g, "").trim() && !/<img/i.test(form.html)) next.html = "Write the email or start from a template.";
    setErrors(next);
    const first = Object.keys(next)[0];
    if (first) {
      const target = first === "audience" ? "audience" : first === "html" ? "content" : "setup";
      setStep(target as TStep);
      requestAnimationFrame(() => document.getElementById(`cc-${first}`)?.focus());
    }
    return !first;
  };

  /** Creates the draft the first time, then updates it. Returns its id. */
  const save = async (quiet = false): Promise<string | null> => {
    if (!form.subject.trim()) {
      validate("setup");
      return null;
    }
    setSaving(true);
    try {
      const body = {
        name: form.name.trim() || form.subject.trim(),
        subject: form.subject.trim(),
        previewText: form.previewText.trim(),
        fromName: form.fromName.trim(),
        fromEmail: form.fromEmail.trim() || undefined,
        replyTo: form.replyTo.trim() || undefined,
        html: form.html || "<p></p>",
        templateId: form.templateId,
        audience: audiencePayload(form.audience),
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
      };
      let id = idRef.current;
      if (id) await emailMarketingService.updateCampaign(accountId, id, body);
      else {
        id = String((await emailMarketingService.createCampaign(accountId, body)).data.doc?.id);
        idRef.current = id;
        const p = new URLSearchParams(params);
        p.set("draft", id);
        p.delete("group");
        p.delete("template");
        setParams(p, { replace: true });
      }
      setDirty(false);
      if (!quiet) toast("Draft saved");
      return id;
    } catch (e) {
      toast(errorText(e, "Couldn't save the draft."), "error");
      return null;
    } finally {
      setSaving(false);
    }
  };

  const goTo = async (target: TStep) => {
    const from = STEPS.findIndex((s) => s.key === step);
    const to = STEPS.findIndex((s) => s.key === target);
    if (to > from) {
      if (!validate(STEPS[to - 1].key)) return;
      // Save as you go once there is a subject, so nothing is lost.
      if (dirty || !idRef.current) await save(true);
    }
    setStep(target);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const index = STEPS.findIndex((s) => s.key === step);

  if (loadState === "loading") {
    return (
      <EmailPage>
        <Skeleton className="h-8 w-60" />
        <Skeleton className="mt-6 h-12" />
        <Skeleton className="mt-6 h-96" />
      </EmailPage>
    );
  }

  return (
    <FeatureGate feature={FEATURE.EMAIL_MARKETING}>
      <EmailPage className="pb-0">
        <PageHeader
          title={draftId ? form.name || form.subject || "Edit campaign" : "New campaign"}
          icon={Mail}
          description="Five short steps. Your draft is saved as you go."
          back={
            <Link to={paths.campaigns} className={cn("mb-3 inline-flex items-center gap-1.5 text-xs font-medium hover:text-[var(--ky-text)]", MUTED)}>
              <ArrowLeft className="size-3.5" aria-hidden /> Campaigns
            </Link>
          }
          actions={
            <KyraButton variant="secondary" onClick={() => void save()} loading={saving} loadingText="Saving…" disabled={!form.subject.trim()}>
              <Save aria-hidden /> Save draft
            </KyraButton>
          }
        />
        {loadState === "error" && (
          <div className="mt-4">
            <ErrorBanner text="Couldn't load this draft." onRetry={loadDraft} />
          </div>
        )}

        {/* Stepper */}
        <nav aria-label="Steps" className="mt-6">
          <ol className="flex items-center gap-1 overflow-x-auto pb-1 sm:gap-2">
            {STEPS.map((s, i) => {
              const done = i < index;
              const current = i === index;
              return (
                <li key={s.key} className="flex min-w-0 shrink-0 items-center gap-1 sm:flex-1 sm:gap-2">
                  <button
                    type="button"
                    onClick={() => void goTo(s.key)}
                    aria-current={current ? "step" : undefined}
                    className={cn(
                      "flex min-w-0 items-center gap-2 rounded-xl px-2 py-1.5 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]",
                      current ? "text-[var(--ky-text)]" : done ? "text-[var(--ky-text)] hover:bg-[var(--ky-bg-surface-sunken)]" : "text-[var(--ky-text-secondary)] hover:bg-[var(--ky-bg-surface-sunken)]",
                    )}
                  >
                    <span
                      className={cn(
                        "grid size-7 shrink-0 place-items-center rounded-full text-xs",
                        current ? "bg-[var(--ky-brand-solid)] text-[var(--ky-brand-on-solid)]" : done ? "bg-[var(--ky-success-bg,var(--ky-primary-subtle))] text-[var(--ky-success,var(--ky-primary-text))]" : "bg-[var(--ky-bg-surface-sunken)]",
                      )}
                    >
                      {done ? <Check className="size-3.5" aria-hidden /> : <s.icon className="size-3.5" aria-hidden />}
                    </span>
                    <span className={cn(!current && "hidden sm:inline")}>{s.label}</span>
                  </button>
                  {i < STEPS.length - 1 && <span aria-hidden className={cn("h-px w-4 shrink-0 sm:w-auto sm:flex-1", done ? "bg-[var(--ky-brand-solid)]" : "bg-[var(--ky-border)]")} />}
                </li>
              );
            })}
          </ol>
        </nav>

        <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
          <div className="min-w-0">
            {step === "setup" && <SetupStep form={form} set={set} errors={errors} />}
            {step === "audience" && <AudienceStep audience={form.audience} setAudience={setAudience} groups={groups} preview={preview} previewing={previewing} error={errors.audience} paths={paths} />}
            {step === "content" && (
              <ContentStep
                accountId={accountId}
                form={form}
                set={set}
                setForm={(patch) => {
                  setForm((f) => ({ ...f, ...patch }));
                  setDirty(true);
                }}
                templates={templates}
                error={errors.html}
                paths={paths}
              />
            )}
            {step === "review" && <ReviewStep accountId={accountId} form={form} preview={preview} save={save} onEdit={(s) => setStep(s)} />}
            {step === "send" && <SendStep accountId={accountId} form={form} preview={preview} save={save} validate={() => validate("review")} paths={paths} onDone={() => setDirty(false)} />}
          </div>
          <aside className="hidden xl:block">
            <Summary form={form} preview={preview} previewing={previewing} groups={groups} />
          </aside>
        </div>

        {/* Step footer */}
        {step !== "send" && (
          <div className="sticky bottom-0 z-20 -mx-4 mt-8 border-t border-[var(--ky-border)] bg-[var(--ky-bg-surface)]/95 backdrop-blur sm:-mx-6 lg:-mx-8">
            <div className="flex items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
              <KyraButton variant="ghost" disabled={index === 0} onClick={() => void goTo(STEPS[index - 1].key)}>
                <ArrowLeft aria-hidden /> Back
              </KyraButton>
              <span className={cn("hidden text-xs sm:block", MUTED)}>
                Step {index + 1} of {STEPS.length}
              </span>
              <KyraButton onClick={() => void goTo(STEPS[index + 1].key)} loading={saving} loadingText="Saving…">
                Next: {STEPS[index + 1].label} <ArrowRight aria-hidden />
              </KyraButton>
            </div>
          </div>
        )}
      </EmailPage>
    </FeatureGate>
  );
}

/* ───────────────────────── Steps ───────────────────────── */

function Field({ id, label, hint, error, children, optional }: { id: string; label: string; hint?: string; error?: string; children: React.ReactNode; optional?: boolean }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="flex items-baseline justify-between text-sm font-medium text-[var(--ky-text)]">
        {label}
        {optional && <span className={cn("text-xs font-normal", MUTED)}>Optional</span>}
      </label>
      {children}
      {error ? (
        <p id={`${id}-error`} className="text-xs text-[var(--ky-danger)]">
          {error}
        </p>
      ) : (
        hint && <p className={cn("text-xs", MUTED)}>{hint}</p>
      )}
    </div>
  );
}

function SetupStep({ form, set, errors }: { form: TForm; set: <K extends keyof TForm>(k: K, v: TForm[K]) => void; errors: Partial<Record<string, string>> }) {
  const input = (key: "name" | "subject" | "previewText" | "fromName" | "fromEmail" | "replyTo", placeholder: string, type = "text") => (
    <input
      id={`cc-${key}`}
      type={type}
      value={form[key]}
      onChange={(e) => set(key, e.target.value)}
      placeholder={placeholder}
      aria-invalid={!!errors[key]}
      aria-describedby={errors[key] ? `cc-${key}-error` : undefined}
      className={INPUT}
    />
  );
  return (
    <div className="space-y-6">
      <section className={cn(CARD, "p-5 sm:p-6")}>
        <h2 className={cn(CARD_TITLE, "flex items-center gap-2")}>
          <Mail className="size-4 text-[var(--ky-text-secondary)]" aria-hidden /> What people see in their inbox
        </h2>
        <div className="mt-5 grid gap-5">
          <Field id="cc-subject" label="Subject line" error={errors.subject} hint={`${form.subject.length}/150 · Short subjects (under 50 characters) get opened more.`}>
            {input("subject", "Christmas festival offer: 20% off for you, {{firstName}}")}
          </Field>
          <Field id="cc-previewText" label="Preview text" optional hint="The grey line shown after the subject in most inboxes.">
            {input("previewText", "Ends 25 December. Use code XMAS20 at checkout.")}
          </Field>
          <InboxPreview form={form} />
        </div>
      </section>
      <section className={cn(CARD, "p-5 sm:p-6")}>
        <h2 className={cn(CARD_TITLE, "flex items-center gap-2")}>
          <Settings2 className="size-4 text-[var(--ky-text-secondary)]" aria-hidden /> Sender and name
        </h2>
        <div className="mt-5 grid gap-5 md:grid-cols-2">
          <Field id="cc-fromName" label="From name" error={errors.fromName}>
            {input("fromName", "Kyra IT Solutions")}
          </Field>
          <Field id="cc-fromEmail" label="From email" optional error={errors.fromEmail} hint="Blank uses your workspace sender. The domain must be verified in Deliverability.">
            {input("fromEmail", "offers@yourcompany.com", "email")}
          </Field>
          <Field id="cc-replyTo" label="Reply-to" optional error={errors.replyTo} hint="Where replies go, if not the from email.">
            {input("replyTo", "sales@yourcompany.com", "email")}
          </Field>
          <Field id="cc-name" label="Campaign name" optional hint="Only your team sees this. Blank uses the subject.">
            {input("name", "Christmas offer 2026")}
          </Field>
        </div>
      </section>
    </div>
  );
}

function InboxPreview({ form }: { form: TForm }) {
  return (
    <div className="rounded-xl border border-dashed border-[var(--ky-border)] bg-[var(--ky-bg-surface-sunken)] p-3">
      <p className={cn("mb-2 text-[11px] font-medium uppercase tracking-wider", MUTED)}>Inbox preview</p>
      <div className="flex items-start gap-3 rounded-lg bg-[var(--ky-bg-surface)] p-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[var(--ky-primary-subtle)] text-sm font-semibold text-[var(--ky-primary-text)]">{(form.fromName || "K").slice(0, 1).toUpperCase()}</span>
        <div className="min-w-0 flex-1 text-sm">
          <p className="truncate font-semibold text-[var(--ky-text)]">{form.fromName || "From name"}</p>
          <p className="truncate">
            <span className="font-medium text-[var(--ky-text)]">{form.subject || "Subject line"}</span>
            <span className={MUTED}> — {form.previewText || "Preview text appears here"}</span>
          </p>
        </div>
      </div>
    </div>
  );
}

function AudienceStep({
  audience,
  setAudience,
  groups,
  preview,
  previewing,
  error,
  paths,
}: {
  audience: TAudience;
  setAudience: (p: Partial<TAudience>) => void;
  groups: TEmailGroup[] | null;
  preview: TPreview | null;
  previewing: boolean;
  error?: string;
  paths: ReturnType<typeof emailPaths>;
}) {
  const modes: { key: TAudience["mode"]; title: string; text: string; icon: LucideIcon }[] = [
    { key: "groups", title: "Email groups", text: "Lists you imported or built, like “Christmas offer group”.", icon: UsersRound },
    { key: "filters", title: "Contacts by filter", text: "Your CRM contacts, narrowed by source or status.", icon: Users },
    { key: "all", title: "All contacts", text: "Everyone in Contacts who has an email address.", icon: Mail },
  ];
  const toggle = (id: string) => setAudience({ groupIds: audience.groupIds.includes(id) ? audience.groupIds.filter((g) => g !== id) : [...audience.groupIds, id] });
  return (
    <div className="space-y-6">
      <section className={cn(CARD, "p-5 sm:p-6")}>
        <h2 className={CARD_TITLE}>Who gets this email?</h2>
        <div role="radiogroup" aria-label="Audience" className="mt-4 grid gap-3 md:grid-cols-3">
          {modes.map((m) => {
            const on = audience.mode === m.key;
            return (
              <button
                key={m.key}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => setAudience({ mode: m.key })}
                className={cn(
                  "flex items-start gap-3 rounded-xl border p-4 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]",
                  on ? "border-[var(--ky-brand-solid)] bg-[var(--ky-primary-subtle)]" : "border-[var(--ky-border)] hover:border-[var(--ky-border-strong)]",
                )}
              >
                <span className={cn("grid size-9 shrink-0 place-items-center rounded-lg", on ? "bg-[var(--ky-brand-solid)] text-[var(--ky-brand-on-solid)]" : "bg-[var(--ky-bg-surface-sunken)] text-[var(--ky-text-secondary)]")}>
                  <m.icon className="size-4" aria-hidden />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-[var(--ky-text)]">{m.title}</span>
                  <span className={cn("mt-0.5 block text-xs", MUTED)}>{m.text}</span>
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {audience.mode === "groups" && (
        <section className={cn(CARD, "p-5 sm:p-6")} aria-labelledby="cc-groups-title">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="cc-groups-title" className={CARD_TITLE}>
              Pick groups
            </h2>
            <KyraButton asChild variant="secondary" size="sm">
              <Link to={`${paths.groups}?new=1`}>
                <Plus aria-hidden /> New group
              </Link>
            </KyraButton>
          </div>
          <p className={cn("mt-1 text-sm", MUTED)}>People in several groups get the email once. Addresses the check marked as not working are left out.</p>
          {error && (
            <p className="mt-3 flex items-center gap-1.5 text-sm text-[var(--ky-danger)]">
              <CircleAlert className="size-4" aria-hidden /> {error}
            </p>
          )}
          {!groups ? (
            <div className="mt-4 grid gap-3 md:grid-cols-2">
              <Skeleton className="h-20" />
              <Skeleton className="h-20" />
            </div>
          ) : !groups.length ? (
            <div className="mt-4 rounded-xl border border-dashed border-[var(--ky-border)] p-6 text-center">
              <UsersRound className="mx-auto size-6 text-[var(--ky-text-secondary)]" aria-hidden />
              <p className="mt-2 text-sm font-medium text-[var(--ky-text)]">No groups yet</p>
              <p className={cn("mt-1 text-sm", MUTED)}>Upload a sheet, paste a Google Sheet link or pick contacts to build one.</p>
              <KyraButton asChild size="sm" className="mt-4">
                <Link to={`${paths.groups}?new=1`}>
                  <Plus aria-hidden /> Create a group
                </Link>
              </KyraButton>
            </div>
          ) : (
            <ul id="cc-audience" tabIndex={-1} className="mt-4 grid gap-3 outline-none md:grid-cols-2">
              {groups.map((g) => {
                const on = audience.groupIds.includes(g.id);
                const working = g.counts.valid + g.counts.risky + g.counts.unknown + g.counts.unchecked;
                return (
                  <li key={g.id}>
                    <label
                      className={cn(
                        "flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-[var(--ky-ring)]",
                        on ? "border-[var(--ky-brand-solid)] bg-[var(--ky-primary-subtle)]" : "border-[var(--ky-border)] hover:border-[var(--ky-border-strong)]",
                      )}
                    >
                      <input type="checkbox" checked={on} onChange={() => toggle(g.id)} className="mt-1 size-4 accent-[var(--ky-brand-solid)]" />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-2">
                          <span aria-hidden className="size-2.5 shrink-0 rounded-full" style={{ background: groupColor(g.color) }} />
                          <span className="truncate text-sm font-semibold text-[var(--ky-text)]">{g.name}</span>
                        </span>
                        <span className={cn("mt-1 block text-xs", MUTED)}>
                          {num(g.memberCount)} people · {num(working)} reachable
                          {g.counts.invalid > 0 && <> · {num(g.counts.invalid)} not working</>}
                        </span>
                      </span>
                    </label>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      {audience.mode === "filters" && (
        <section className={cn(CARD, "grid gap-5 p-5 sm:p-6 md:grid-cols-2")}>
          <KyraSelectField
            id="cc-source"
            label="Source"
            options={[{ label: "Any source", value: "" }, { label: "Chatbot", value: "chatbot" }, ...sourceOptions]}
            value={audience.filters.source ?? ""}
            onValueChange={(v) => setAudience({ filters: { ...audience.filters, source: v || undefined } })}
          />
          <KyraSelectField
            id="cc-status"
            label="Status"
            options={[{ label: "Any status", value: "" }, ...contactStatusOptions]}
            value={audience.filters.status ?? ""}
            onValueChange={(v) => setAudience({ filters: { ...audience.filters, status: v || undefined } })}
            hint="Unsubscribed people are always skipped when sending."
          />
        </section>
      )}

      <AudienceCount preview={preview} previewing={previewing} />
    </div>
  );
}

function AudienceCount({ preview, previewing, compact }: { preview: TPreview | null; previewing: boolean; compact?: boolean }) {
  const cells = [
    { label: "Will receive", value: preview?.eligible, strong: true },
    { label: "In audience", value: preview?.audience },
    { label: "Duplicates", value: preview ? preview.audience - preview.unique : undefined },
    { label: "Skipped", value: preview ? preview.unique - preview.eligible : undefined, hint: "Unsubscribed, bounced, suppressed or not working" },
  ];
  return (
    <section aria-live="polite" aria-busy={previewing} className={cn(CARD, compact ? "p-4" : "p-5 sm:p-6")}>
      <div className="flex items-center justify-between">
        <h2 className={CARD_TITLE}>Audience</h2>
        {previewing && <Spinner />}
      </div>
      <dl className={cn("mt-3 grid gap-3", compact ? "grid-cols-2" : "grid-cols-2 sm:grid-cols-4")}>
        {cells.map((c) => (
          <div key={c.label} title={c.hint} className="rounded-xl bg-[var(--ky-bg-surface-sunken)] p-3">
            <dt className={cn("text-xs", MUTED)}>{c.label}</dt>
            <dd className={cn("mt-1 tabular-nums", c.strong ? "text-xl font-semibold text-[var(--ky-text)]" : "text-base font-medium text-[var(--ky-text)]")}>{num(c.value ?? null)}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function ContentStep({
  accountId,
  form,
  set,
  setForm,
  templates,
  error,
  paths,
}: {
  accountId: string;
  form: TForm;
  set: <K extends keyof TForm>(k: K, v: TForm[K]) => void;
  setForm: (p: Partial<TForm>) => void;
  templates: EmailTemplate[] | null;
  error?: string;
  paths: ReturnType<typeof emailPaths>;
}) {
  const [picking, setPicking] = useState(false);
  const [editorKey, setEditorKey] = useState(0);
  const apply = (t: EmailTemplate) => {
    if (form.html.replace(/<[^>]*>/g, "").trim() && !window.confirm("Replace what you've written with this template?")) return;
    setForm({ html: t.html, templateId: String(t.id ?? t._id), subject: form.subject || t.subject, previewText: form.previewText || t.preheader || "" });
    setEditorKey((k) => k + 1);
    setPicking(false);
    toast(`Template “${t.name}” added. Edit it as you like.`, "info");
  };
  return (
    <section className={cn(CARD, "p-5 sm:p-6")}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className={CARD_TITLE}>Email content</h2>
          <p className={cn("mt-1 text-sm", MUTED)}>Write it here, or start from a saved template. An unsubscribe link is added at the bottom for you.</p>
        </div>
        <KyraButton variant="secondary" size="sm" onClick={() => setPicking(true)}>
          <LayoutTemplate aria-hidden /> Use a template
        </KyraButton>
      </div>
      {error && (
        <p id="cc-html-error" className="mt-3 flex items-center gap-1.5 text-sm text-[var(--ky-danger)]">
          <CircleAlert className="size-4" aria-hidden /> {error}
        </p>
      )}
      <div id="cc-html" tabIndex={-1} className="mt-4 outline-none">
        <RichEmailEditor key={editorKey} value={form.html} onChange={(html) => set("html", html)} accountId={accountId} label="Email content" invalid={!!error} describedBy={error ? "cc-html-error" : undefined} minHeight="min-h-[26rem]" />
      </div>

      <Dialog open={picking} onOpenChange={setPicking}>
        <DialogContent className={cn(DIALOG, "sm:max-w-3xl")}>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <LayoutTemplate className="size-4" aria-hidden /> Start from a template
            </DialogTitle>
            <DialogDescription>The template is copied into this campaign. Changes here don't change the template.</DialogDescription>
          </DialogHeader>
          {!templates ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <Skeleton className="h-40" />
              <Skeleton className="h-40" />
            </div>
          ) : !templates.length ? (
            <div className="rounded-xl border border-dashed border-[var(--ky-border)] p-8 text-center">
              <LayoutTemplate className="mx-auto size-6 text-[var(--ky-text-secondary)]" aria-hidden />
              <p className="mt-2 text-sm font-medium">No templates yet</p>
              <p className={cn("mt-1 text-sm", MUTED)}>Save an email once and reuse it for every campaign.</p>
              <KyraButton asChild size="sm" className="mt-4">
                <Link to={`${paths.templates}?new=1`}>
                  <Plus aria-hidden /> Create a template
                </Link>
              </KyraButton>
            </div>
          ) : (
            <ul className="grid max-h-[60vh] gap-3 overflow-y-auto sm:grid-cols-2">
              {templates.map((t) => (
                <li key={String(t.id ?? t._id)}>
                  <button
                    type="button"
                    onClick={() => apply(t)}
                    className="group block w-full overflow-hidden rounded-xl border border-[var(--ky-border)] text-left outline-none hover:border-[var(--ky-brand-solid)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]"
                  >
                    <div className="pointer-events-none h-36 overflow-hidden bg-white">
                      <EmailPreviewFrame html={t.html} className="h-[28rem] origin-top-left scale-50 [width:200%]" title={`Preview of ${t.name}`} />
                    </div>
                    <div className="border-t border-[var(--ky-border)] p-3">
                      <p className="truncate text-sm font-semibold text-[var(--ky-text)]">{t.name}</p>
                      <p className={cn("truncate text-xs", MUTED)}>{t.subject}</p>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}

type TCheck = { ok: boolean; warn?: boolean; title: string; text: string; fix?: TStep };

function checksOf(form: TForm, preview: TPreview | null): TCheck[] {
  const text = form.html.replace(/<[^>]*>/g, " ");
  const unknownTags = Array.from(new Set(Array.from(`${form.subject} ${form.html}`.matchAll(/\{\{(\w+)\}\}/g)).map((m) => m[1]))).filter((t) => !KNOWN_TAGS.has(t));
  const links = (form.html.match(/<a\s[^>]*href=/gi) ?? []).length;
  const images = (form.html.match(/<img\s/gi) ?? []).length;
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return [
    { ok: !!form.subject.trim(), title: "Subject line", text: form.subject.trim() ? `“${form.subject.trim()}”${form.subject.length > 60 ? " · long subjects get cut off on phones" : ""}` : "Missing", warn: form.subject.length > 60, fix: "setup" },
    { ok: !!form.fromName.trim(), title: "Sender", text: `${form.fromName || "—"} ${form.fromEmail ? `<${form.fromEmail}>` : "· workspace sender"}`, fix: "setup" },
    { ok: (preview?.eligible ?? 0) > 0, title: "Audience", text: preview ? `${num(preview.eligible)} people will get it${preview.unique - preview.eligible > 0 ? `, ${num(preview.unique - preview.eligible)} skipped` : ""}` : "Checking…", fix: "audience" },
    { ok: words > 0 || images > 0, title: "Content", text: `${num(words)} words · ${images} picture${images === 1 ? "" : "s"} · ${links} link${links === 1 ? "" : "s"}`, fix: "content" },
    { ok: true, warn: unknownTags.length > 0, title: "Personal fields", text: unknownTags.length ? `Unknown: ${unknownTags.map((t) => `{{${t}}}`).join(", ")}. These print as blank.` : "All personal fields are filled in for each person.", fix: "content" },
    { ok: true, warn: images > 0 && words < 20, title: "Text and pictures", text: images > 0 && words < 20 ? "Mostly pictures. Add some text: picture-only emails land in spam more often." : "Good balance of text.", fix: "content" },
    { ok: !!form.previewText.trim(), warn: !form.previewText.trim(), title: "Preview text", text: form.previewText.trim() || "Not set. Inboxes will show the first line of the email instead.", fix: "setup" },
  ].map((c) => ({ ...c, ok: c.ok || !!c.warn, warn: c.warn ?? false })) as TCheck[];
}

function ReviewStep({ accountId, form, preview, save, onEdit }: { accountId: string; form: TForm; preview: TPreview | null; save: (quiet?: boolean) => Promise<string | null>; onEdit: (s: TStep) => void }) {
  const [device, setDevice] = useState<"desktop" | "phone">("desktop");
  const [testTo, setTestTo] = useState("");
  const [testing, setTesting] = useState(false);
  const checks = checksOf(form, preview);
  const sendTest = async () => {
    const list = testTo.split(/[,;\s]+/).filter(Boolean);
    if (!list.length || list.some((e) => !EMAIL_RE.test(e))) return toast("Enter one or more valid email addresses.", "error");
    if (list.length > 5) return toast("Up to 5 test addresses at a time.", "error");
    setTesting(true);
    try {
      const id = await save(true);
      if (!id) return;
      for (const to of list) await emailMarketingService.test(accountId, id, to);
      toast(`Test sent to ${list.join(", ")}`);
    } catch (e) {
      toast(errorText(e, "The test didn't send."), "error");
    } finally {
      setTesting(false);
    }
  };
  return (
    <div className="space-y-6">
      <section className={cn(CARD, "p-5 sm:p-6")}>
        <h2 className={CARD_TITLE}>Checklist</h2>
        <ul className="mt-4 divide-y divide-[var(--ky-border)]">
          {checks.map((c) => (
            <li key={c.title} className="flex items-start gap-3 py-3">
              {!c.ok ? (
                <CircleAlert className="mt-0.5 size-5 shrink-0 text-[var(--ky-danger)]" aria-label="Needs fixing" />
              ) : c.warn ? (
                <CircleAlert className="mt-0.5 size-5 shrink-0 text-[var(--ky-warning)]" aria-label="Worth a look" />
              ) : (
                <CircleCheck className="mt-0.5 size-5 shrink-0 text-[var(--ky-success,var(--ky-primary-text))]" aria-label="Ready" />
              )}
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-[var(--ky-text)]">{c.title}</p>
                <p className={cn("break-words text-sm", MUTED)}>{c.text}</p>
              </div>
              {c.fix && (!c.ok || c.warn) && (
                <KyraButton variant="link" size="sm" onClick={() => onEdit(c.fix!)}>
                  Fix
                </KyraButton>
              )}
            </li>
          ))}
        </ul>
      </section>

      <section className={cn(CARD, "overflow-hidden")}>
        <div className="flex flex-wrap items-center justify-between gap-3 p-5 pb-3 sm:px-6">
          <h2 className={CARD_TITLE}>Preview</h2>
          <div role="tablist" aria-label="Preview size" className="flex rounded-lg bg-[var(--ky-bg-surface-sunken)] p-0.5">
            {(
              [
                ["desktop", "Desktop", Monitor],
                ["phone", "Phone", Smartphone],
              ] as const
            ).map(([k, label, Icon]) => (
              <button
                key={k}
                type="button"
                role="tab"
                aria-selected={device === k}
                onClick={() => setDevice(k)}
                className={cn(
                  "inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-xs font-medium outline-none focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]",
                  device === k ? "bg-[var(--ky-bg-surface)] text-[var(--ky-text)] shadow-[var(--ky-shadow-xs)]" : "text-[var(--ky-text-secondary)]",
                )}
              >
                <Icon className="size-3.5" aria-hidden /> {label}
              </button>
            ))}
          </div>
        </div>
        <div className="border-t border-[var(--ky-border)] bg-[var(--ky-bg-surface-sunken)] p-4">
          <div className={cn("mx-auto overflow-hidden rounded-xl border border-[var(--ky-border)] bg-white shadow-sm transition-[max-width]", device === "phone" ? "max-w-[380px]" : "max-w-[720px]")}>
            <div className="border-b border-slate-200 px-4 py-3 text-sm text-slate-900">
              <p className="font-semibold">{form.subject || "No subject"}</p>
              <p className="text-xs text-slate-500">
                {form.fromName} {form.fromEmail && <>&lt;{form.fromEmail}&gt;</>}
              </p>
            </div>
            <EmailPreviewFrame html={form.html} className="h-[32rem]" />
          </div>
        </div>
      </section>

      <section className={cn(CARD, "p-5 sm:p-6")}>
        <h2 className={cn(CARD_TITLE, "flex items-center gap-2")}>
          <FlaskConical className="size-4 text-[var(--ky-text-secondary)]" aria-hidden /> Send a test
        </h2>
        <p className={cn("mt-1 text-sm", MUTED)}>See it in a real inbox first. Personal fields show sample values and the subject starts with [TEST].</p>
        <form
          className="mt-4 flex flex-col gap-3 sm:flex-row"
          onSubmit={(e) => {
            e.preventDefault();
            void sendTest();
          }}
        >
          <label htmlFor="cc-test" className="sr-only">
            Test email addresses
          </label>
          <input id="cc-test" value={testTo} onChange={(e) => setTestTo(e.target.value)} placeholder="you@company.com, teammate@company.com" className={INPUT} />
          <KyraButton type="submit" variant="secondary" loading={testing} loadingText="Sending…" className="shrink-0">
            <Send aria-hidden /> Send test
          </KyraButton>
        </form>
      </section>
    </div>
  );
}

function SendStep({
  accountId,
  form,
  preview,
  save,
  validate,
  paths,
  onDone,
}: {
  accountId: string;
  form: TForm;
  preview: TPreview | null;
  save: (quiet?: boolean) => Promise<string | null>;
  validate: () => boolean;
  paths: ReturnType<typeof emailPaths>;
  onDone: () => void;
}) {
  const navigate = useNavigate();
  const [mode, setMode] = useState<"now" | "later">("now");
  const [at, setAt] = useState<Date | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [problem, setProblem] = useState("");
  const min = useMemo(() => new Date(Date.now() + 5 * 60_000), []);
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  const blocked = checksOf(form, preview).filter((c) => !c.ok);

  const go = async () => {
    setProblem("");
    if (!validate()) return;
    if (mode === "later" && (!at || at.getTime() < Date.now() + 60_000)) return setProblem("Pick a time at least a few minutes from now.");
    setBusy(true);
    try {
      const id = await save(true);
      if (!id) return;
      if (mode === "later") {
        await emailMarketingService.schedule(accountId, id, { scheduledAt: at!.toISOString(), timezone: tz });
        toast("Campaign scheduled");
      } else {
        await emailMarketingService.sendNow(accountId, id);
        toast("Sending started. Watch the numbers come in on the report.");
      }
      onDone();
      navigate(paths.campaign(id));
    } catch (e) {
      setProblem(errorText(e, "That didn't work. Try again."));
      setConfirm(false);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {blocked.length > 0 && (
        <div role="alert" className="flex items-start gap-3 rounded-xl border border-[var(--ky-danger)]/40 bg-[var(--ky-danger-bg)] p-4 text-sm text-[var(--ky-danger)]">
          <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>Fix these first: {blocked.map((b) => b.title).join(", ")}.</span>
        </div>
      )}
      <section className={cn(CARD, "p-5 sm:p-6")}>
        <h2 className={CARD_TITLE}>When should it go out?</h2>
        <div role="radiogroup" aria-label="When to send" className="mt-4 grid gap-3 md:grid-cols-2">
          {(
            [
              ["now", "Send now", "Starts within a minute. Big lists go out in batches.", Send],
              ["later", "Schedule", "Pick a date and time. You can still edit it until then.", CalendarClock],
            ] as const
          ).map(([k, title, text, Icon]) => (
            <button
              key={k}
              type="button"
              role="radio"
              aria-checked={mode === k}
              onClick={() => setMode(k)}
              className={cn(
                "flex items-start gap-3 rounded-xl border p-4 text-left outline-none focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]",
                mode === k ? "border-[var(--ky-brand-solid)] bg-[var(--ky-primary-subtle)]" : "border-[var(--ky-border)] hover:border-[var(--ky-border-strong)]",
              )}
            >
              <span className={cn("grid size-9 shrink-0 place-items-center rounded-lg", mode === k ? "bg-[var(--ky-brand-solid)] text-[var(--ky-brand-on-solid)]" : "bg-[var(--ky-bg-surface-sunken)] text-[var(--ky-text-secondary)]")}>
                <Icon className="size-4" aria-hidden />
              </span>
              <span>
                <span className="block text-sm font-semibold text-[var(--ky-text)]">{title}</span>
                <span className={cn("mt-0.5 block text-xs", MUTED)}>{text}</span>
              </span>
            </button>
          ))}
        </div>
        {mode === "later" && (
          <div className="mt-5 max-w-sm space-y-1.5">
            <span className="text-sm font-medium text-[var(--ky-text)]">Send on</span>
            <KyraDateTimeField value={at} onChange={setAt} min={min} label="Send on" placeholder="Pick a date and time" />
            <p className={cn("text-xs", MUTED)}>Your time zone: {tz}</p>
          </div>
        )}
        {problem && (
          <p role="alert" className="mt-4 flex items-center gap-1.5 text-sm text-[var(--ky-danger)]">
            <CircleAlert className="size-4" aria-hidden /> {problem}
          </p>
        )}
        <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-[var(--ky-border)] pt-5">
          <KyraButton size="lg" disabled={blocked.length > 0 || (mode === "later" && !at)} onClick={() => (mode === "now" ? setConfirm(true) : void go())} loading={busy && mode === "later"} loadingText="Scheduling…">
            {mode === "now" ? <Send aria-hidden /> : <CalendarClock aria-hidden />}
            {mode === "now" ? `Send to ${num(preview?.eligible ?? 0)} people` : "Schedule campaign"}
          </KyraButton>
          <KyraButton variant="ghost" onClick={() => void save().then((id) => id && navigate(paths.campaigns))}>
            Save and finish later
          </KyraButton>
        </div>
      </section>

      <Dialog open={confirm} onOpenChange={setConfirm}>
        <DialogContent className={cn(DIALOG, "sm:max-w-md")}>
          <DialogHeader>
            <DialogTitle>Send “{form.subject}” now?</DialogTitle>
            <DialogDescription>
              It goes to {num(preview?.eligible ?? 0)} people and can't be unsent. You can pause it while it's still sending.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <KyraButton variant="ghost" onClick={() => setConfirm(false)}>
              Not yet
            </KyraButton>
            <KyraButton onClick={() => void go()} loading={busy} loadingText="Starting…">
              <Send aria-hidden /> Send now
            </KyraButton>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Summary({ form, preview, previewing, groups }: { form: TForm; preview: TPreview | null; previewing: boolean; groups: TEmailGroup[] | null }) {
  const picked = groups?.filter((g) => form.audience.groupIds.includes(g.id)) ?? [];
  return (
    <div className="sticky top-6 space-y-4">
      <AudienceCount preview={preview} previewing={previewing} compact />
      <section className={cn(CARD, "space-y-3 p-4 text-sm")}>
        <h2 className={CARD_TITLE}>Summary</h2>
        <dl className="space-y-2">
          <div>
            <dt className={cn("text-xs", MUTED)}>Subject</dt>
            <dd className="break-words text-[var(--ky-text)]">{form.subject || "—"}</dd>
          </div>
          <div>
            <dt className={cn("text-xs", MUTED)}>From</dt>
            <dd className="break-words text-[var(--ky-text)]">{form.fromName || "—"}</dd>
          </div>
          <div>
            <dt className={cn("text-xs", MUTED)}>Audience</dt>
            <dd className="text-[var(--ky-text)]">
              {form.audience.mode === "all" ? (
                "All contacts"
              ) : form.audience.mode === "filters" ? (
                "Contacts by filter"
              ) : picked.length ? (
                <span className="mt-1 flex flex-wrap gap-1">
                  {picked.map((g) => (
                    <Pill key={g.id} tone="neutral">
                      {g.name}
                    </Pill>
                  ))}
                </span>
              ) : (
                "No groups picked"
              )}
            </dd>
          </div>
          <div>
            <dt className={cn("text-xs", MUTED)}>Design</dt>
            <dd className="text-[var(--ky-text)]">{isDesignedHtml(form.html) ? "Designed template" : form.html ? "Written in the editor" : "—"}</dd>
          </div>
        </dl>
      </section>
    </div>
  );
}
