import {
  ArrowLeft,
  CalendarClock,
  Check,
  FileText,
  FlaskConical,
  IndianRupee,
  Megaphone,
  MessageCircle,
  Save,
  Send,
  ShieldCheck,
  Smartphone,
  TriangleAlert,
  UsersRound,
} from "lucide-react";
import { enqueueSnackbar } from "notistack";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";

import { KyraButton, KyraDateTimeField, KyraFieldLabel, KyraPhoneField, KyraSelectField, KyraSlidingTabs, validatePhone } from "@/components/kyra";
import { FeatureGate } from "@/components/subscription/FeatureGate";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { WHATSAPP_MARKETING_PATHS } from "@/constants/routes/whatsapp-marketing.path";
import { FEATURE } from "@/constants/subscription.constant";
import useDebounce from "@/hooks/useDebounce";
import { useScrollSpy } from "@/hooks/useScrollSpy";
import { cn } from "@/lib/utils";
import { PERMISSIONS, hasPermission } from "@/rbac";
import { useAuthStore } from "@/stores";
import { useAccountAccessStore } from "@/stores/account-access.store";
import type { ApiError } from "@/types";

import { whatsappBroadcastService } from "./services/whatsapp-broadcast.service";
import type {
  TAudience,
  TAudienceOptions,
  TAudiencePreview,
  TBroadcastContext,
  TCampaignVariable,
  TMarketingTemplate,
  TRetargetSegment,
  TTemplateSlot,
  TWhatsAppCampaign,
} from "./types";
import {
  CARD,
  Card,
  DIALOG,
  EmptyState,
  ErrorBanner,
  INPUT,
  MUTED,
  MarketingPage,
  MessagePreview,
  PageHeader,
  Pill,
  SEGMENT_TEXT,
  SOURCE_OPTIONS,
  Skeleton,
  defaultVariables,
  money,
  num,
  slotProblems,
  sourceLabel,
  urlPrefix,
} from "./ui/wa-ui";

const toast = (message: string, variant: "success" | "error" | "info" = "success") => enqueueSnackbar(message, { variant });
const TIMEZONE = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";

type TForm = {
  name: string;
  templateId: string;
  variables: TCampaignVariable[];
  audienceMode: "all" | "filters" | "retarget";
  sources: string[];
  tags: string[];
  retarget?: { campaignId: string; segment: TRetargetSegment };
  excludeOptedOut: boolean;
  when: "now" | "later";
  scheduledAt: Date | null;
};

const EMPTY: TForm = { name: "", templateId: "", variables: [], audienceMode: "all", sources: [], tags: [], excludeOptedOut: true, when: "now", scheduledAt: null };

const STEPS = [
  { id: "details", label: "Details" },
  { id: "audience", label: "Audience" },
  { id: "template", label: "Template" },
  { id: "preview", label: "Preview" },
  { id: "schedule", label: "Schedule" },
] as const;
const STEP_IDS = STEPS.map((s) => `wa-${s.id}`);

function audienceOf(form: TForm): TAudience {
  if (form.audienceMode === "retarget" && form.retarget) return { mode: "retarget", retarget: form.retarget };
  if (form.audienceMode === "filters" && (form.sources.length || form.tags.length)) {
    return { mode: "filters", filters: { ...(form.sources.length ? { sources: form.sources } : {}), ...(form.tags.length ? { tags: form.tags } : {}) } };
  }
  return { mode: "all" };
}

function formOf(c: TWhatsAppCampaign): TForm {
  const filters = c.audience?.filters ?? {};
  const mode = c.audience?.mode === "retarget" ? "retarget" : c.audience?.mode === "filters" ? "filters" : "all";
  return {
    ...EMPTY,
    name: c.name,
    templateId: c.templateId,
    variables: c.variables ?? [],
    audienceMode: mode,
    sources: [...(filters.sources ?? []), ...(filters.source ? [filters.source] : [])],
    tags: filters.tags ?? [],
    retarget: c.audience?.retarget,
    excludeOptedOut: c.excludeOptedOut !== false,
    when: c.scheduledAt && new Date(c.scheduledAt).getTime() > Date.now() ? "later" : "now",
    scheduledAt: c.scheduledAt ? new Date(c.scheduledAt) : null,
  };
}

/** Create / edit a WhatsApp campaign (Figma N7 "Create WhatsApp campaign"). `?draft=<id>` edits a draft. */
const CreateWhatsAppCampaignPage = () => {
  const accountId = useAuthStore((s) => s.accountId) ?? "";
  const permissions = useAccountAccessStore((s) => s.permissions) ?? [];
  const canSend = hasPermission(permissions, PERMISSIONS.WHATSAPP_MARKETING.SEND);
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const draftId = params.get("draft") ?? "";
  const presetTemplate = params.get("template") ?? "";

  const [form, setForm] = useState<TForm>(EMPTY);
  const [templates, setTemplates] = useState<TMarketingTemplate[] | null>(null);
  const [context, setContext] = useState<TBroadcastContext | null>(null);
  const [options, setOptions] = useState<TAudienceOptions | null>(null);
  const [sourceCampaign, setSourceCampaign] = useState<TWhatsAppCampaign | null>(null);
  const [preview, setPreview] = useState<TAudiencePreview | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [busy, setBusy] = useState<null | "draft" | "send">(null);
  const [testOpen, setTestOpen] = useState(false);
  const [showErrors, setShowErrors] = useState(false);

  const set = <K extends keyof TForm>(key: K, value: TForm[K]) => setForm((f) => ({ ...f, [key]: value }));

  const load = useCallback(async () => {
    if (!accountId) return;
    setState("loading");
    try {
      const [tpl, ctx, opts, draft] = await Promise.all([
        whatsappBroadcastService.templates(accountId),
        whatsappBroadcastService.context(accountId).catch(() => null),
        whatsappBroadcastService.audienceOptions(accountId).catch(() => null),
        draftId ? whatsappBroadcastService.getCampaign(accountId, draftId) : Promise.resolve(null),
      ]);
      const list = (tpl.data?.docs ?? []) as TMarketingTemplate[];
      setTemplates(list);
      // "Use in a campaign" from Templates: ?template=<id> starts a new campaign with it.
      const preset = !draftId ? list.find((t) => t.id === presetTemplate) : undefined;
      if (preset) setForm((f) => ({ ...f, templateId: preset.id, variables: defaultVariables(preset), name: f.name || preset.name.replace(/_/g, " ") }));
      setContext((ctx?.data?.doc ?? null) as TBroadcastContext | null);
      setOptions((opts?.data?.doc ?? null) as TAudienceOptions | null);
      const campaign = (draft?.data?.doc ?? null) as TWhatsAppCampaign | null;
      if (campaign) {
        if (!["DRAFT", "SCHEDULED"].includes(campaign.status)) {
          navigate(WHATSAPP_MARKETING_PATHS.campaign(accountId, campaign.id), { replace: true });
          return;
        }
        setForm(formOf(campaign));
        const sourceId = campaign.audience?.retarget?.campaignId;
        if (sourceId) {
          const src = await whatsappBroadcastService.getCampaign(accountId, sourceId).catch(() => null);
          setSourceCampaign((src?.data?.doc ?? null) as TWhatsAppCampaign | null);
        }
      }
      setState("ready");
    } catch {
      setState("error");
    }
  }, [accountId, draftId, navigate, presetTemplate]);

  useEffect(() => {
    void load();
  }, [load]);

  const template = useMemo(() => templates?.find((t) => t.id === form.templateId) ?? null, [templates, form.templateId]);
  const slots = useMemo(() => template?.slots ?? [], [template]);
  const problems = useMemo(() => slotProblems(slots, form.variables), [slots, form.variables]);

  const pickTemplate = (id: string) => {
    const next = templates?.find((t) => t.id === id);
    setForm((f) => ({ ...f, templateId: id, variables: next ? defaultVariables(next) : [], name: f.name || (next ? next.name.replace(/_/g, " ") : "") }));
  };

  const setVariable = (key: string, patch: Partial<TCampaignVariable>) =>
    setForm((f) => ({ ...f, variables: f.variables.some((v) => v.key === key) ? f.variables.map((v) => (v.key === key ? { ...v, ...patch } : v)) : [...f.variables, { key, source: "static", ...patch }] }));

  // Audience count + cost, after a short pause while choosing filters.
  const audience = audienceOf(form);
  const audienceKey = useDebounce(JSON.stringify({ audience, excludeOptedOut: form.excludeOptedOut }), 300);
  useEffect(() => {
    if (!accountId || state !== "ready") return;
    let live = true;
    setPreviewing(true);
    const body = JSON.parse(audienceKey) as { audience: TAudience; excludeOptedOut: boolean };
    whatsappBroadcastService
      .previewAudience(accountId, body)
      .then((res) => live && setPreview((res.data?.doc ?? null) as TAudiencePreview | null))
      .catch(() => live && setPreview(null))
      .finally(() => live && setPreviewing(false));
    return () => {
      live = false;
    };
  }, [accountId, audienceKey, state]);

  const eligible = preview?.eligible ?? 0;
  const overQuota = !!context && Number.isFinite(context.remainingQuota) && eligible > context.remainingQuota;
  const scheduleProblem =
    form.when === "later" && (!form.scheduledAt ? "Pick a date and time" : form.scheduledAt.getTime() <= Date.now() ? "Pick a time in the future" : form.scheduledAt.getTime() > Date.now() + 61 * 86_400_000 ? "Schedule up to two months ahead" : "");
  const filtersEmpty = form.audienceMode === "filters" && !form.sources.length && !form.tags.length;

  const done: Record<(typeof STEPS)[number]["id"], boolean> = {
    details: !!form.name.trim(),
    audience: eligible > 0 && !filtersEmpty,
    template: !!template && !Object.keys(problems).length,
    preview: !!template,
    schedule: !scheduleProblem,
  };
  const ready = Object.values(done).every(Boolean) && !overQuota;
  const spy = useScrollSpy(STEP_IDS, { enabled: state === "ready" && !!templates });

  const payload = () => ({
    name: form.name.trim() || template?.name || "WhatsApp campaign",
    templateId: form.templateId,
    audience,
    excludeOptedOut: form.excludeOptedOut,
    timezone: TIMEZONE,
    variables: form.variables,
  });

  /** Create or update the draft; returns its id. */
  const saveDraft = async () => {
    if (draftId) {
      await whatsappBroadcastService.updateCampaign(accountId, draftId, payload());
      return draftId;
    }
    const res = await whatsappBroadcastService.createCampaign(accountId, payload());
    const id = String(res.data?.doc?.id ?? "");
    setParams({ draft: id }, { replace: true });
    return id;
  };

  const onSaveDraft = async () => {
    if (!form.templateId) {
      setShowErrors(true);
      toast("Pick a template first, so the draft knows what to send.", "error");
      return;
    }
    setBusy("draft");
    try {
      await saveDraft();
      toast("Draft saved");
    } catch (e) {
      toast((e as ApiError)?.message || "Couldn't save the draft.", "error");
    } finally {
      setBusy(null);
    }
  };

  const onSend = async () => {
    setShowErrors(true);
    if (!ready) {
      const first = STEPS.find((s) => !done[s.id]);
      if (first) spy.jump(`wa-${first.id}`);
      toast(overQuota ? "This audience is bigger than today's WhatsApp sending limit." : "Finish the highlighted steps first.", "error");
      return;
    }
    setBusy("send");
    try {
      const id = await saveDraft();
      if (form.when === "later" && form.scheduledAt) {
        await whatsappBroadcastService.schedule(accountId, id, { scheduledAt: form.scheduledAt.toISOString(), timezone: TIMEZONE });
        toast(`Scheduled for ${form.scheduledAt.toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}`);
      } else {
        await whatsappBroadcastService.sendNow(accountId, id);
        toast("Campaign is sending");
      }
      navigate(WHATSAPP_MARKETING_PATHS.campaign(accountId, id));
    } catch (e) {
      toast((e as ApiError)?.message || "Couldn't send the campaign.", "error");
    } finally {
      setBusy(null);
    }
  };

  const businessName = context?.verifiedName || context?.displayPhoneNumber;

  return (
    <FeatureGate feature={FEATURE.WHATSAPP_MESSAGING}>
      <MarketingPage className="@container">
        <PageHeader
          eyebrow="WhatsApp marketing"
          title={draftId ? "Edit WhatsApp campaign" : "Create WhatsApp campaign"}
          icon={Megaphone}
          description="Build a campaign, review your audience and schedule delivery."
          back={
            <Link to={WHATSAPP_MARKETING_PATHS.campaigns(accountId)} className={cn("mb-3 inline-flex items-center gap-1.5 text-xs font-medium hover:text-[var(--ky-text)]", MUTED)}>
              <ArrowLeft className="size-3.5" aria-hidden /> Campaigns
            </Link>
          }
        />

        {state === "error" && (
          <div className="mt-6">
            <ErrorBanner text="Couldn't load templates and your WhatsApp number." onRetry={load} />
          </div>
        )}

        {state === "loading" && (
          <div className="mt-6 grid gap-4 @3xl:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-64" />
            ))}
          </div>
        )}

        {state === "ready" && templates && (
          <>
            {/* Steps */}
            <nav aria-label="Steps" className={cn(CARD, "sticky top-0 z-20 mt-6 px-2 py-2 shadow-sm")}>
              <KyraSlidingTabs
                mode="nav"
                label="Steps"
                value={spy.active}
                onChange={spy.jump}
                className="mx-0 px-0"
                itemClassName="h-10 gap-2 px-2.5"
                items={STEPS.map((step, i) => {
                  const ok = done[step.id];
                  const warn = showErrors && !ok;
                  return {
                    value: `wa-${step.id}`,
                    icon: (
                      <span
                        className={cn(
                          "grid size-6 place-items-center rounded-full border text-xs tabular-nums transition-colors duration-300",
                          ok ? "border-transparent bg-[var(--ky-success)] text-white" : warn ? "border-[var(--ky-danger)] text-[var(--ky-danger)]" : "border-[var(--ky-border-strong)] text-[var(--ky-text-secondary)]",
                        )}
                      >
                        {ok ? <Check className="size-3.5" aria-hidden /> : i + 1}
                      </span>
                    ),
                    label: (
                      <>
                        {step.label}
                        <span className="sr-only">{ok ? "(done)" : "(to do)"}</span>
                      </>
                    ),
                  };
                })}
              />
            </nav>

            {!templates.length && (
              <div className="mt-4">
                <EmptyState
                  icon={FileText}
                  title="No approved marketing templates"
                  text="WhatsApp only allows approved templates for campaigns. Create a Marketing template and wait for Meta to approve it (usually minutes)."
                  action={
                    <KyraButton asChild size="sm">
                      <Link to={WHATSAPP_MARKETING_PATHS.templates(accountId)}>
                        <FileText aria-hidden /> Go to templates
                      </Link>
                    </KyraButton>
                  }
                />
              </div>
            )}

            <div className="mt-4 grid items-start gap-4 @2xl:grid-cols-2 @6xl:grid-cols-3">
              {/* Details */}
              <Card id="wa-details" title="Details" icon={MessageCircle} className="scroll-mt-20">
                <div className="space-y-4">
                  <div className="flex flex-col gap-1.5">
                    <KyraFieldLabel htmlFor="wa-name" label="Campaign name" requirement="required" />
                    <input
                      id="wa-name"
                      value={form.name}
                      maxLength={120}
                      onChange={(e) => set("name", e.target.value)}
                      placeholder="e.g. April offer · WhatsApp"
                      aria-invalid={(showErrors && !form.name.trim()) || undefined}
                      className={INPUT}
                    />
                    {showErrors && !form.name.trim() && <p className="text-xs text-[var(--ky-danger)]">Enter a campaign name</p>}
                  </div>
                  <div>
                    <p className="text-sm font-medium text-[var(--ky-text)]">Send from</p>
                    <div className="mt-1.5 flex items-center gap-3 rounded-[10px] border border-[var(--ky-border)] bg-[var(--ky-bg-surface-sunken)] px-3 py-2.5">
                      <Smartphone className="size-4 shrink-0 text-[var(--ky-text-secondary)]" aria-hidden />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm text-[var(--ky-text)]">{businessName || "WhatsApp number"}</p>
                        {context?.displayPhoneNumber && context.verifiedName && <p className={cn("truncate text-xs", MUTED)}>{context.displayPhoneNumber}</p>}
                      </div>
                      {context?.isConnected ? <Pill tone="success">Connected</Pill> : <Pill tone="warning">Not connected</Pill>}
                    </div>
                    {context && (
                      <p className={cn("mt-1.5 text-xs", MUTED)}>
                        {context.messagingLimitLabel} · {Number.isFinite(context.remainingQuota) && context.remainingQuota < 1e12 ? `${num(context.remainingQuota)} people left today` : "no daily limit"} · quality {context.qualityRating.toLowerCase()}
                      </p>
                    )}
                  </div>
                </div>
              </Card>

              {/* Audience */}
              <Card id="wa-audience" title="Audience" icon={UsersRound} className="scroll-mt-20">
                <AudienceEditor form={form} set={set} options={options} sourceCampaign={sourceCampaign} showErrors={showErrors} filtersEmpty={filtersEmpty} />
                <div className="mt-4 rounded-xl bg-[var(--ky-bg-surface-sunken)] p-3" aria-live="polite">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className={cn("text-sm", MUTED)}>Will receive it</span>
                    <span className={cn("text-xl font-semibold tabular-nums text-[var(--ky-text)]", previewing && "opacity-50")}>{preview ? num(eligible) : "—"}</span>
                  </div>
                  {preview && preview.excluded > 0 && (
                    <p className={cn("mt-1 text-xs", MUTED)}>
                      {num(preview.excluded)} left out (opted out or duplicate number)
                    </p>
                  )}
                  {preview && eligible === 0 && !previewing && <p className="mt-1 text-xs text-[var(--ky-danger)]">Nobody matches. Change the audience.</p>}
                  {overQuota && (
                    <p className="mt-2 flex items-start gap-1.5 text-xs text-[var(--ky-warning)]">
                      <TriangleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                      Your number can message {num(context?.remainingQuota)} more people today. Narrow the audience or send tomorrow.
                    </p>
                  )}
                </div>
              </Card>

              {/* Template + variables */}
              <Card id="wa-template" title="Template + variables" icon={FileText} className="scroll-mt-20 @2xl:col-span-2 @6xl:col-span-1">
                <div className="space-y-4">
                  <KyraSelectField
                    id="wa-template-select"
                    label="Template"
                    requirement="required"
                    value={form.templateId}
                    onValueChange={pickTemplate}
                    placeholder={templates.length ? "Pick an approved marketing template" : "No approved templates yet"}
                    disabled={!templates.length}
                    options={templates.map((t) => ({ value: t.id, label: t.name.replace(/_/g, " "), hint: `${t.language} · approved`, keywords: [t.name] }))}
                    error={showErrors && !form.templateId ? "Pick a template" : undefined}
                    hint={
                      <span className="inline-flex items-center gap-1">
                        <ShieldCheck className="size-3.5 text-[var(--ky-success)]" aria-hidden /> Only Meta-approved Marketing templates can be used.
                      </span>
                    }
                  />
                  {template && slots.length === 0 && <p className={cn("text-sm", MUTED)}>This template has no variables. Everyone gets the same message.</p>}
                  {slots.map((slot) => (
                    <SlotEditor
                      key={slot.key}
                      slot={slot}
                      template={template}
                      variable={form.variables.find((v) => v.key === slot.key)}
                      problem={showErrors ? problems[slot.key] : undefined}
                      onChange={(patch) => setVariable(slot.key, patch)}
                    />
                  ))}
                </div>
              </Card>

              {/* Phone preview */}
              <Card id="wa-preview" title="Phone preview" icon={Smartphone} className="scroll-mt-20">
                <MessagePreview template={template} variables={form.variables} businessName={businessName} />
                {template && (
                  <p className={cn("mt-2 text-xs", MUTED)}>
                    Shown for a sample contact, “Asha Rao”. Highlighted parts change per person.
                  </p>
                )}
                {template && canSend && (
                  <KyraButton variant="secondary" size="sm" className="mt-3" onClick={() => setTestOpen(true)} disabled={!!Object.keys(problems).length}>
                    <FlaskConical aria-hidden /> Send a test to my phone
                  </KyraButton>
                )}
              </Card>

              {/* Schedule */}
              <Card id="wa-schedule" title="Schedule" icon={CalendarClock} className="scroll-mt-20">
                <div className="space-y-4">
                  <div role="radiogroup" aria-label="When to send" className="grid grid-cols-2 gap-2">
                    {(
                      [
                        { value: "now", label: "Send now", icon: Send },
                        { value: "later", label: "Schedule", icon: CalendarClock },
                      ] as const
                    ).map((o) => (
                      <button
                        key={o.value}
                        type="button"
                        role="radio"
                        aria-checked={form.when === o.value}
                        onClick={() => set("when", o.value)}
                        className={cn(
                          "flex items-center gap-2 rounded-[10px] border px-3 py-2.5 text-left text-sm font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]",
                          form.when === o.value ? "border-[var(--ky-brand-solid)] bg-[var(--ky-primary-subtle)] text-[var(--ky-primary-text)]" : "border-[var(--ky-border-strong)] text-[var(--ky-text)] hover:bg-[var(--ky-bg-surface-sunken)]",
                        )}
                      >
                        <o.icon className="size-4" aria-hidden /> {o.label}
                      </button>
                    ))}
                  </div>
                  {form.when === "later" && (
                    <div className="flex flex-col gap-1.5">
                      <KyraFieldLabel htmlFor="wa-when" label="Date and time" requirement="required" />
                      <KyraDateTimeField id="wa-when" label="Send at" value={form.scheduledAt} min={new Date()} onChange={(d) => set("scheduledAt", d)} />
                      <p className={cn("text-xs", showErrors && scheduleProblem ? "text-[var(--ky-danger)]" : MUTED)}>{(showErrors && scheduleProblem) || `Your time zone: ${TIMEZONE}`}</p>
                    </div>
                  )}
                  <div className="rounded-xl bg-[var(--ky-bg-surface-sunken)] p-3">
                    <p className={cn("flex items-center gap-1.5 text-xs font-medium", MUTED)}>
                      <IndianRupee className="size-3.5" aria-hidden /> Cost estimate
                    </p>
                    <p className="mt-1 text-sm tabular-nums text-[var(--ky-text)]">
                      {preview?.cost ? (
                        <>
                          {num(preview.cost.recipients)} × {money(preview.cost.rate, preview.cost.currency)} = <strong className="font-semibold">{money(preview.cost.total, preview.cost.currency)}</strong>
                        </>
                      ) : (
                        "—"
                      )}
                    </p>
                    <p className={cn("mt-1 text-xs", MUTED)}>Meta bills each delivered marketing message. Rates vary by country.</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {canSend && (
                      <KyraButton onClick={onSend} loading={busy === "send"} loadingText={form.when === "later" ? "Scheduling…" : "Sending…"} disabled={!!busy || !templates.length}>
                        {form.when === "later" ? <CalendarClock aria-hidden /> : <Send aria-hidden />}
                        {form.when === "later" ? "Schedule" : `Send to ${preview ? num(eligible) : "…"}`}
                      </KyraButton>
                    )}
                    <KyraButton variant="secondary" onClick={onSaveDraft} loading={busy === "draft"} loadingText="Saving…" disabled={!!busy || !templates.length}>
                      <Save aria-hidden /> Save draft
                    </KyraButton>
                  </div>
                  {!canSend && <p className={cn("text-xs", MUTED)}>You can save drafts. Ask an admin for the “Send” permission to send campaigns.</p>}
                </div>
              </Card>
            </div>
          </>
        )}

        <TestDialog open={testOpen} onOpenChange={setTestOpen} accountId={accountId} templateId={form.templateId} variables={form.variables} />
      </MarketingPage>
    </FeatureGate>
  );
};

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]",
        active ? "border-[var(--ky-brand-solid)] bg-[var(--ky-primary-subtle)] text-[var(--ky-primary-text)]" : "border-[var(--ky-border-strong)] text-[var(--ky-text)] hover:bg-[var(--ky-bg-surface-sunken)]",
      )}
    >
      {active && <Check className="size-3" aria-hidden />}
      {children}
    </button>
  );
}

function AudienceEditor({
  form,
  set,
  options,
  sourceCampaign,
  showErrors,
  filtersEmpty,
}: {
  form: TForm;
  set: <K extends keyof TForm>(key: K, value: TForm[K]) => void;
  options: TAudienceOptions | null;
  sourceCampaign: TWhatsAppCampaign | null;
  showErrors: boolean;
  filtersEmpty: boolean;
}) {
  const [tagQuery, setTagQuery] = useState("");
  const toggle = (key: "sources" | "tags", value: string) => set(key, form[key].includes(value) ? form[key].filter((v) => v !== value) : [...form[key], value]);
  const tags = (options?.tags ?? []).filter((t) => t.value.toLowerCase().includes(tagQuery.trim().toLowerCase()));
  const modes = [
    { value: "all" as const, label: "All contacts", hint: options ? `${num(options.withPhone)} with a phone number` : "Everyone with a phone number" },
    { value: "filters" as const, label: "By source or tag", hint: "Only contacts that match" },
    ...(form.retarget ? [{ value: "retarget" as const, label: "Follow-up", hint: sourceCampaign ? `From “${sourceCampaign.name}”` : "From an earlier campaign" }] : []),
  ];

  return (
    <div className="space-y-4">
      <div role="radiogroup" aria-label="Who gets it" className="space-y-2">
        {modes.map((m) => (
          <button
            key={m.value}
            type="button"
            role="radio"
            aria-checked={form.audienceMode === m.value}
            onClick={() => set("audienceMode", m.value)}
            className={cn(
              "flex w-full items-start gap-3 rounded-[10px] border px-3 py-2.5 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]",
              form.audienceMode === m.value ? "border-[var(--ky-brand-solid)] bg-[var(--ky-primary-subtle)]" : "border-[var(--ky-border-strong)] hover:bg-[var(--ky-bg-surface-sunken)]",
            )}
          >
            <span className={cn("mt-0.5 grid size-4 shrink-0 place-items-center rounded-full border-2", form.audienceMode === m.value ? "border-[var(--ky-brand-solid)]" : "border-[var(--ky-border-strong)]")}>
              {form.audienceMode === m.value && <span className="size-1.5 rounded-full bg-[var(--ky-brand-solid)]" />}
            </span>
            <span>
              <span className="block text-sm font-medium text-[var(--ky-text)]">{m.label}</span>
              <span className={cn("block text-xs", MUTED)}>{m.hint}</span>
            </span>
          </button>
        ))}
      </div>

      {form.audienceMode === "filters" && (
        <div className="space-y-3">
          <div>
            <p className="text-sm font-medium text-[var(--ky-text)]">Source</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {(options?.sources ?? []).map((s) => (
                <Chip key={s.value} active={form.sources.includes(s.value)} onClick={() => toggle("sources", s.value)}>
                  {sourceLabel(s.value)} <span className={MUTED}>{num(s.count)}</span>
                </Chip>
              ))}
              {!options?.sources.length && <p className={cn("text-xs", MUTED)}>No sources on your contacts yet.</p>}
            </div>
          </div>
          <div>
            <p className="text-sm font-medium text-[var(--ky-text)]">Tags</p>
            {(options?.tags.length ?? 0) > 8 && (
              <input value={tagQuery} onChange={(e) => setTagQuery(e.target.value)} placeholder="Search tags" aria-label="Search tags" className={cn(INPUT, "mt-2 h-9")} />
            )}
            <div className="mt-2 flex max-h-40 flex-wrap gap-2 overflow-y-auto">
              {tags.map((t) => (
                <Chip key={t.value} active={form.tags.includes(t.value)} onClick={() => toggle("tags", t.value)}>
                  {t.value} <span className={MUTED}>{num(t.count)}</span>
                </Chip>
              ))}
              {!options?.tags.length && <p className={cn("text-xs", MUTED)}>No tags on your contacts yet.</p>}
            </div>
          </div>
          <p className={cn("text-xs", showErrors && filtersEmpty ? "text-[var(--ky-danger)]" : MUTED)}>
            {filtersEmpty ? "Pick at least one source or tag." : "Contacts matching any chosen source and any chosen tag."}
          </p>
        </div>
      )}

      {form.audienceMode === "retarget" && form.retarget && (
        <div role="radiogroup" aria-label="Which people" className="flex flex-wrap gap-2">
          {(Object.keys(SEGMENT_TEXT) as TRetargetSegment[]).map((segment) => (
            <Chip key={segment} active={form.retarget?.segment === segment} onClick={() => set("retarget", { campaignId: form.retarget!.campaignId, segment })}>
              {SEGMENT_TEXT[segment].label}
            </Chip>
          ))}
          <p className={cn("w-full text-xs", MUTED)}>{SEGMENT_TEXT[form.retarget.segment].hint}</p>
        </div>
      )}

      <label className="flex items-start justify-between gap-3">
        <span>
          <span className="block text-sm font-medium text-[var(--ky-text)]">Skip people who opted out</span>
          <span className={cn("block text-xs", MUTED)}>Recommended. Messaging opted-out people hurts your number's quality.</span>
        </span>
        <Switch checked={form.excludeOptedOut} onCheckedChange={(v) => set("excludeOptedOut", v)} aria-label="Skip people who opted out" />
      </label>
    </div>
  );
}

const SLOT_KIND_LEGEND: Record<TTemplateSlot["kind"], string> = {
  text: "Variable",
  media: "Header",
  url: "Button link",
  coupon: "Coupon code",
};

function SlotEditor({
  slot,
  template,
  variable,
  problem,
  onChange,
}: {
  slot: TTemplateSlot;
  template: TMarketingTemplate | null;
  variable?: TCampaignVariable;
  problem?: string;
  onChange: (patch: Partial<TCampaignVariable>) => void;
}) {
  const id = `wa-slot-${slot.key.replace(/[^a-z0-9]/gi, "-")}`;
  const errorId = `${id}-error`;
  const invalid = !!problem;
  const fixed = slot.kind !== "text";

  return (
    <fieldset className="rounded-xl border border-[var(--ky-border)] p-3">
      <legend className="px-1 font-mono text-xs text-[var(--ky-text-secondary)]">{slot.kind === "text" ? `{{${slot.name}}}` : SLOT_KIND_LEGEND[slot.kind]}</legend>
      <div className="space-y-2.5">
        {!fixed && (
          <KyraSelectField
            id={`${id}-source`}
            label="Fill with"
            value={variable?.source ?? ""}
            onValueChange={(v) => onChange({ source: v as TCampaignVariable["source"] })}
            options={SOURCE_OPTIONS}
            placeholder="Choose what goes here"
            searchable={false}
          />
        )}
        {slot.kind === "media" && (
          <div className="flex flex-col gap-1.5">
            <KyraFieldLabel htmlFor={id} label={`${slot.label} link`} requirement="required" />
            <input
              id={id}
              type="url"
              inputMode="url"
              value={variable?.value ?? ""}
              onChange={(e) => onChange({ source: "static", value: e.target.value })}
              placeholder="https://…"
              aria-invalid={invalid || undefined}
              aria-describedby={invalid ? errorId : `${id}-hint`}
              className={INPUT}
            />
            {!invalid && (
              <p id={`${id}-hint`} className={cn("text-xs", MUTED)}>
                A public link WhatsApp can download ({slot.format === "IMAGE" ? "JPG or PNG, up to 5 MB" : slot.format === "VIDEO" ? "MP4, up to 16 MB" : "PDF, up to 100 MB"}).
              </p>
            )}
          </div>
        )}
        {slot.format === "DOCUMENT" && (
          <input value={variable?.filename ?? ""} onChange={(e) => onChange({ filename: e.target.value })} placeholder="File name people see (optional)" aria-label="File name people see" className={INPUT} />
        )}
        {(slot.kind === "url" || slot.kind === "coupon" || variable?.source === "static") && slot.kind !== "media" && (
          <div className="flex flex-col gap-1.5">
            {fixed && <KyraFieldLabel htmlFor={id} label={slot.label} requirement="required" />}
            <div className={cn("flex items-center", slot.kind === "url" && "gap-0")}>
              {slot.kind === "url" && (
                <span className={cn("max-w-[45%] truncate rounded-l-[10px] border border-r-0 border-[var(--ky-border-strong)] bg-[var(--ky-bg-surface-sunken)] px-2.5 py-2 text-xs", MUTED)} title={urlPrefix(template, slot)}>
                  {urlPrefix(template, slot) || "link/"}
                </span>
              )}
              <input
                id={id}
                value={variable?.value ?? ""}
                onChange={(e) => onChange({ source: "static", value: e.target.value })}
                placeholder={slot.example ? `e.g. ${slot.example}` : slot.kind === "coupon" ? "SAVE10" : "Text for everyone"}
                aria-label={fixed ? undefined : "Text for everyone"}
                aria-invalid={invalid || undefined}
                aria-describedby={invalid ? errorId : undefined}
                className={cn(INPUT, slot.kind === "url" && "rounded-l-none")}
              />
            </div>
          </div>
        )}
        {variable?.source === "attribute" && (
          <input
            value={variable.value ?? ""}
            onChange={(e) => onChange({ value: e.target.value })}
            placeholder="Contact field name, e.g. city"
            aria-label="Contact field name"
            aria-invalid={invalid || undefined}
            className={INPUT}
          />
        )}
        {!fixed && variable && variable.source !== "static" && (
          <input
            value={variable.fallback ?? ""}
            onChange={(e) => onChange({ fallback: e.target.value })}
            placeholder={["name", "first_name", "last_name"].includes(variable.source) ? "If empty, use: there" : "If empty, use… (required)"}
            aria-label="Value when the contact has none"
            aria-invalid={(invalid && problem?.includes("fallback")) || undefined}
            className={INPUT}
          />
        )}
        {invalid && (
          <p id={errorId} className="text-xs text-[var(--ky-danger)]">
            {problem}
          </p>
        )}
      </div>
    </fieldset>
  );
}

function TestDialog({
  open,
  onOpenChange,
  accountId,
  templateId,
  variables,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  accountId: string;
  templateId: string;
  variables: TCampaignVariable[];
}) {
  const [phone, setPhone] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  const send = async () => {
    const problem = validatePhone(phone, { required: true, label: "WhatsApp number" });
    if (problem) {
      setError(problem);
      return;
    }
    setSending(true);
    try {
      await whatsappBroadcastService.test(accountId, { templateId, phone: phone.replace(/\D/g, ""), variables });
      toast("Test sent. Check WhatsApp on that phone.");
      onOpenChange(false);
    } catch (e) {
      setError((e as ApiError)?.message || "The test didn't send.");
    } finally {
      setSending(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={cn(DIALOG, "sm:max-w-md")}>
        <DialogHeader>
          <DialogTitle>Send a test</DialogTitle>
          <DialogDescription>The template goes to this number with the variables you set. Contact fields show their fallback.</DialogDescription>
        </DialogHeader>
        <KyraPhoneField
          id="wa-test-phone"
          label="WhatsApp number"
          value={phone}
          onChange={(v) => {
            setPhone(v);
            setError("");
          }}
          error={error || undefined}
          validationLabel="WhatsApp number"
        />
        <DialogFooter>
          <KyraButton variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </KyraButton>
          <KyraButton onClick={send} loading={sending} loadingText="Sending…">
            <Send aria-hidden /> Send test
          </KyraButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default CreateWhatsAppCampaignPage;
