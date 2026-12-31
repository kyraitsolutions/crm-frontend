import {
  AlignLeft,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Building2,
  Check,
  CheckSquare,
  ChevronDown,
  Code2,
  Copy,
  ExternalLink,
  Loader2,
  Mail,
  MessageSquareText,
  Phone,
  Plus,
  ShieldCheck,
  Trash2,
  Type,
  UserRound,
  X,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";

import { KyraSelectField } from "@/components/kyra";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { LEAD_FORM_PATHS } from "@/constants";
import { cn } from "@/lib/utils";
import { hasPermission, PERMISSIONS } from "@/rbac";
import { ToastMessageService } from "@/services";
import { useAccountAccessStore } from "@/stores/account-access.store";
import { useTeamsStore } from "@/stores/team.store";

import { EMPTY_FORM, embedCode, FIELD_TYPE_LABELS, formLink, leadFormApi, previewFields, type TBuiltIns, type TCustomField, type TFieldType, type TLeadForm, type TLeadFormInput } from "./lead-form.api";
import { LeadFormFields } from "./lead-form-fields";

// Lead form builder (Figma N9 "Lead form builder"): field palette · the form as visitors see
// it (click a field to edit it) · settings and embed. Saves the whole form at once.

const toast = new ToastMessageService();

const CARD = "rounded-2xl border border-[var(--ky-border)] bg-[var(--ky-bg-surface)]";
const INPUT =
  "h-10 w-full rounded-lg border border-[var(--ky-border-strong)] bg-[var(--ky-bg-surface)] px-3 text-sm text-[var(--ky-text)] outline-none placeholder:text-[var(--ky-text-secondary)] focus-visible:border-[var(--ky-brand-500)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)] read-only:bg-[var(--ky-bg-surface-sunken)]";
const LABEL = "text-xs font-semibold text-[var(--ky-text-secondary)]";
const BUTTON =
  "inline-flex h-9 shrink-0 items-center gap-2 rounded-lg border border-[var(--ky-border)] bg-[var(--ky-bg-surface)] px-3 text-sm font-medium text-[var(--ky-text)] outline-none transition-colors hover:bg-[var(--ky-bg-surface-sunken)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)] disabled:opacity-50";
const ICON_BUTTON =
  "grid size-8 place-items-center rounded-lg text-[var(--ky-text-secondary)] outline-none hover:bg-[var(--ky-bg-surface-sunken)] hover:text-[var(--ky-text)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)] disabled:pointer-events-none disabled:opacity-35";

const BUILT_INS: { key: keyof TBuiltIns; field: string; label: string; icon: LucideIcon }[] = [
  { key: "name", field: "name", label: "Full name", icon: UserRound },
  { key: "email", field: "email", label: "Email", icon: Mail },
  { key: "phoneNumber", field: "phone", label: "Phone", icon: Phone },
  { key: "company", field: "company", label: "Company", icon: Building2 },
  { key: "message", field: "message", label: "Message", icon: MessageSquareText },
];

const ADDABLE: { type: TFieldType; icon: LucideIcon; label: string }[] = [
  { type: "text", icon: Type, label: "Short text" },
  { type: "textarea", icon: AlignLeft, label: "Long text" },
  { type: "dropdown", icon: ChevronDown, label: "Dropdown" },
  { type: "checkbox", icon: CheckSquare, label: "Checkbox" },
  { type: "consent", icon: ShieldCheck, label: "Consent checkbox" },
];

const NEW_FIELD: Record<TFieldType, TCustomField> = {
  text: { label: "Short answer", type: "text", required: false, options: [] },
  textarea: { label: "Tell us more", type: "textarea", required: false, options: [] },
  email: { label: "Email", type: "email", required: false, options: [] },
  phone: { label: "Phone", type: "phone", required: false, options: [] },
  dropdown: { label: "Choose one", type: "dropdown", required: false, options: ["Option 1", "Option 2"] },
  checkbox: { label: "Send me product updates", type: "checkbox", required: false, options: [] },
  consent: { label: "I agree to be contacted about my request.", type: "consent", required: true, options: [] },
};

const CTA_OPTIONS = [
  { value: "none", label: "No button" },
  { value: "whatsapp", label: "Chat on WhatsApp" },
  { value: "phone", label: "Call us" },
  { value: "email", label: "Email us" },
  { value: "open_website", label: "Open a website" },
];

const toInput = (form: TLeadForm): TLeadFormInput => ({
  formTitle: form.formTitle,
  formDescription: form.formDescription || "",
  headerImage: form.headerImage || "",
  formName: form.formName,
  status: form.status,
  formFields: {
    name: form.formFields?.name !== false,
    email: form.formFields?.email !== false,
    phoneNumber: form.formFields?.phoneNumber !== false,
    company: !!form.formFields?.company,
    message: !!form.formFields?.message,
    customFields: (form.formFields?.customFields ?? []).map((c) => ({ ...c, type: c.type || "text", options: c.options ?? [], required: !!c.required })),
  },
  successMessage: form.successMessage || "",
  successCTA: form.successCTA === ("link" as never) ? "open_website" : form.successCTA,
  successCTADestination: form.successCTADestination || "",
  redirectUrl: form.redirectUrl || "",
  buttonText: form.buttonText || "Submit",
  ownerId: form.ownerId,
});

type TSelection = { kind: "custom"; index: number } | { kind: "builtin"; key: keyof TBuiltIns } | null;

export default function LeadFormBuilderPage() {
  const { accountId = "", formId } = useParams();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const permissions = useAccountAccessStore((state) => state.permissions);
  const canSave = formId ? hasPermission(permissions, PERMISSIONS.LEADS_FORMS.UPDATE) : hasPermission(permissions, PERMISSIONS.LEADS_FORMS.CREATE);
  const readOnly = pathname.endsWith("/view") || !canSave;

  const [form, setForm] = useState<TLeadFormInput | null>(formId ? null : EMPTY_FORM);
  const [saved, setSaved] = useState<TLeadForm | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<TSelection>(null);
  const getTeams = useTeamsStore((state) => state.getTeams);
  const [team, setTeam] = useState<{ value: string; label: string }[]>([]);

  useEffect(() => {
    if (!formId) return;
    let cancelled = false;
    leadFormApi
      .one(accountId, formId)
      .then((response) => {
        if (cancelled) return;
        const doc = (response.data as { doc?: TLeadForm })?.doc;
        if (!doc) throw new Error("Lead form not found");
        setSaved(doc);
        setForm(toInput(doc));
      })
      .catch((err) => !cancelled && setLoadError((err as { message?: string })?.message || "The form couldn't be loaded."));
    return () => {
      cancelled = true;
    };
  }, [accountId, formId]);

  useEffect(() => {
    let cancelled = false;
    getTeams()
      .then((members) => {
        if (cancelled) return;
        setTeam(
          (members ?? []).map((m: { userId?: string; email?: string; userProfile?: { firstName?: string; lastName?: string } }) => ({
            value: String(m.userId),
            label: [m.userProfile?.firstName, m.userProfile?.lastName].filter(Boolean).join(" ") || m.email || "Team member",
          })),
        );
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [getTeams]);

  // Leaving with unsaved changes: the browser asks first.
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const fields = useMemo(() => (form ? previewFields(form) : []), [form]);

  if (loadError) {
    return (
      <div className="px-4 py-10 text-center sm:px-6">
        <p className="text-base font-semibold text-[var(--ky-text)]">{loadError}</p>
        <Link to={LEAD_FORM_PATHS.getList(accountId)} className={cn(BUTTON, "mt-4")}>
          <ArrowLeft className="size-4" /> Back to lead forms
        </Link>
      </div>
    );
  }
  if (!form) {
    return (
      <div className="grid gap-4 px-4 py-5 sm:px-6 xl:grid-cols-[240px_minmax(0,1fr)_340px]">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-80 rounded-2xl" />
        ))}
      </div>
    );
  }

  const update = (patch: Partial<TLeadFormInput>) => {
    setForm((f) => (f ? { ...f, ...patch } : f));
    setDirty(true);
    setError(null);
  };
  const updateFields = (patch: Partial<TLeadFormInput["formFields"]>) => update({ formFields: { ...form.formFields, ...patch } });
  const updateCustom = (index: number, patch: Partial<TCustomField>) =>
    updateFields({ customFields: form.formFields.customFields.map((c, i) => (i === index ? { ...c, ...patch } : c)) });

  const toggleBuiltIn = (key: keyof TBuiltIns) => {
    const next = { ...form.formFields, [key]: !form.formFields[key] };
    if (!next.email && !next.phoneNumber) {
      toast.error("Keep email or phone on, so you can reach the lead.");
      return;
    }
    updateFields({ [key]: next[key] });
    setSelected(next[key] ? { kind: "builtin", key } : null);
  };
  const addField = (type: TFieldType) => {
    if (form.formFields.customFields.length >= 20) return toast.error("A form can have up to 20 extra fields.");
    updateFields({ customFields: [...form.formFields.customFields, { ...NEW_FIELD[type], options: [...NEW_FIELD[type].options] }] });
    setSelected({ kind: "custom", index: form.formFields.customFields.length });
  };
  const moveField = (index: number, by: -1 | 1) => {
    const list = [...form.formFields.customFields];
    const to = index + by;
    if (to < 0 || to >= list.length) return;
    [list[index], list[to]] = [list[to], list[index]];
    updateFields({ customFields: list });
    setSelected({ kind: "custom", index: to });
  };
  const removeField = (index: number) => {
    updateFields({ customFields: form.formFields.customFields.filter((_, i) => i !== index) });
    setSelected(null);
  };

  const save = async () => {
    if (!form.formTitle.trim()) return setError("Give the form a title.");
    const empty = form.formFields.customFields.findIndex((c) => !c.label.trim());
    if (empty >= 0) {
      setSelected({ kind: "custom", index: empty });
      return setError("Give every field a label.");
    }
    setSaving(true);
    setError(null);
    try {
      const body = { ...form, successCTA: form.successCTA || undefined } as TLeadFormInput;
      const response = formId ? await leadFormApi.update(accountId, formId, body) : await leadFormApi.create(accountId, body);
      const doc = (response.data as { doc?: TLeadForm })?.doc;
      setDirty(false);
      toast.success(formId ? "Form saved" : "Form created. Copy its link or embed code to start collecting leads.");
      if (doc) {
        setSaved(doc);
        setForm(toInput(doc));
        if (!formId) navigate(LEAD_FORM_PATHS.update(accountId, doc.id), { replace: true });
      }
    } catch (err) {
      setError((err as { message?: string })?.message || "The form couldn't be saved.");
    } finally {
      setSaving(false);
    }
  };

  const customIndex = (key: string) => form.formFields.customFields.findIndex((c, i) => (c.key || `custom_${i}`) === key);
  const builtInFor = (key: string) => BUILT_INS.find((b) => b.field === key);

  return (
    <div className="min-w-0 px-4 py-5 sm:px-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <Link to={LEAD_FORM_PATHS.getList(accountId)} className="inline-flex items-center gap-1 text-[11px] font-medium uppercase tracking-wider text-[var(--ky-primary-text)] hover:underline">
            <ArrowLeft className="size-3" /> Lead forms
          </Link>
          <h1 className="mt-1 truncate text-xl font-semibold leading-7 text-[var(--ky-text)]">{formId ? saved?.formTitle || form.formTitle : "New lead form"}</h1>
          <p className="mt-1 text-sm text-[var(--ky-text-secondary)]">{readOnly ? "View only" : "Add fields on the left, click a field to edit it, then save and share."}</p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {dirty && !readOnly && <span className="text-xs font-medium text-[var(--ky-warning)]">Unsaved changes</span>}
          {saved && (
            <a href={formLink(saved.id)} target="_blank" rel="noopener noreferrer" className={cn(BUTTON, "h-10")}>
              <ExternalLink className="size-4" /> Open form
            </a>
          )}
          {!readOnly && (
            <button
              type="button"
              onClick={() => void save()}
              disabled={saving || (!dirty && !!formId)}
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-[var(--ky-brand-600)] px-4 text-sm font-semibold text-white shadow-sm outline-none hover:bg-[var(--ky-brand-700)] focus-visible:ring-2 focus-visible:ring-[var(--ky-brand-300)] disabled:opacity-60"
            >
              {saving ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
              {formId ? "Save" : "Create form"}
            </button>
          )}
        </div>
      </header>

      {error && (
        <p role="alert" className="mt-4 rounded-lg bg-[var(--ky-danger-bg)] px-3 py-2 text-sm text-[var(--ky-danger)]">
          {error}
        </p>
      )}

      <div className="mt-5 grid items-start gap-4 lg:grid-cols-[220px_minmax(0,1fr)] xl:grid-cols-[240px_minmax(0,1fr)_340px]">
        {/* Field palette */}
        {!readOnly && (
          <section aria-label="Field palette" className={cn(CARD, "p-4 lg:sticky lg:top-4")}>
            <h2 className="text-sm font-semibold text-[var(--ky-text)]">Field palette</h2>
            <p className="mt-3 text-[11px] font-semibold uppercase tracking-wider text-[var(--ky-text-secondary)]">Contact details</p>
            <ul className="mt-1.5 flex flex-wrap gap-1.5 lg:flex-col">
              {BUILT_INS.map(({ key, label, icon: Icon }) => {
                const on = form.formFields[key];
                return (
                  <li key={key}>
                    <button
                      type="button"
                      aria-pressed={on}
                      onClick={() => toggleBuiltIn(key)}
                      className={cn(
                        "flex w-full items-center gap-2 rounded-lg border px-2.5 py-2 text-left text-sm outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]",
                        on ? "border-[var(--ky-brand-300)] bg-[var(--ky-primary-subtle)] text-[var(--ky-primary-text)]" : "border-[var(--ky-border)] text-[var(--ky-text)] hover:bg-[var(--ky-bg-surface-sunken)]",
                      )}
                    >
                      <Icon className="size-4 shrink-0" />
                      <span className="flex-1">{label}</span>
                      {on ? <Check className="size-3.5" aria-label="On the form" /> : <Plus className="size-3.5 opacity-60" aria-label="Add" />}
                    </button>
                  </li>
                );
              })}
            </ul>
            <p className="mt-4 text-[11px] font-semibold uppercase tracking-wider text-[var(--ky-text-secondary)]">Add a field</p>
            <ul className="mt-1.5 flex flex-wrap gap-1.5 lg:flex-col">
              {ADDABLE.map(({ type, icon: Icon, label }) => (
                <li key={type}>
                  <button
                    type="button"
                    onClick={() => addField(type)}
                    className="flex w-full items-center gap-2 rounded-lg border border-[var(--ky-border)] px-2.5 py-2 text-left text-sm text-[var(--ky-text)] outline-none transition-colors hover:bg-[var(--ky-bg-surface-sunken)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]"
                  >
                    <Plus className="size-3.5 shrink-0 text-[var(--ky-text-secondary)]" />
                    <Icon className="size-4 shrink-0 text-[var(--ky-text-secondary)]" />
                    {label}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* The form, as visitors see it */}
        <section aria-label="Form preview" className={cn(CARD, "overflow-hidden", readOnly && "lg:col-span-2 xl:col-span-2")}>
          {form.headerImage && /^https:\/\//.test(form.headerImage) && <img src={form.headerImage} alt="" className="h-40 w-full object-cover" />}
          <div className="flex flex-col gap-5 p-5 sm:p-7">
            <div>
              <p className="text-xl font-semibold text-[var(--ky-text)]">{form.formTitle || "Untitled form"}</p>
              {form.formDescription && <p className="mt-1 text-sm text-[var(--ky-text-secondary)]">{form.formDescription}</p>}
            </div>
            <ul className="flex flex-col gap-2">
              {fields.map((field) => {
                const index = customIndex(field.key);
                const builtIn = builtInFor(field.key);
                const isSelected = selected && ((selected.kind === "custom" && selected.index === index && index >= 0) || (selected.kind === "builtin" && builtIn?.key === selected.key));
                return (
                  <li key={field.key + index}>
                    <div
                      className={cn(
                        "group relative rounded-xl border p-3 transition-colors",
                        readOnly ? "border-transparent p-0" : isSelected ? "border-[var(--ky-brand-400)] bg-[var(--ky-primary-subtle)]/40" : "border-transparent hover:border-[var(--ky-border)]",
                      )}
                    >
                      {!readOnly && (
                        <button
                          type="button"
                          aria-label={`Edit ${field.label}`}
                          aria-expanded={!!isSelected}
                          onClick={() => setSelected(index >= 0 ? { kind: "custom", index } : builtIn ? { kind: "builtin", key: builtIn.key } : null)}
                          className="absolute inset-0 z-10 rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]"
                        />
                      )}
                      <div className={cn(!readOnly && "pointer-events-none")} aria-hidden={!readOnly || undefined}>
                        <LeadFormFields fields={[field]} values={{}} idPrefix="preview" />
                      </div>
                    </div>
                    {isSelected && selected?.kind === "custom" && (
                      <FieldEditor
                        field={form.formFields.customFields[index]}
                        index={index}
                        count={form.formFields.customFields.length}
                        onChange={(patch) => updateCustom(index, patch)}
                        onMove={(by) => moveField(index, by)}
                        onRemove={() => removeField(index)}
                        onClose={() => setSelected(null)}
                      />
                    )}
                    {isSelected && selected?.kind === "builtin" && builtIn && (
                      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--ky-border)] bg-[var(--ky-bg-surface-sunken)] px-3 py-2 text-sm text-[var(--ky-text-secondary)]">
                        <span>
                          Built-in field, saved on the lead as <b className="text-[var(--ky-text)]">{builtIn.label.toLowerCase()}</b>.
                        </span>
                        <button type="button" onClick={() => toggleBuiltIn(builtIn.key)} className={cn(BUTTON, "h-8")}>
                          <Trash2 className="size-3.5" /> Remove
                        </button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
            <span className="inline-flex h-11 items-center justify-center self-start rounded-[10px] bg-[var(--ky-brand-600)] px-5 text-sm font-semibold text-white">{form.buttonText || "Submit"}</span>
          </div>
        </section>

        {/* Settings and embed */}
        <section aria-label="Settings and embed" className={cn(CARD, "p-4 lg:col-span-2 xl:sticky xl:top-4 xl:col-span-1")}>
          <h2 className="text-sm font-semibold text-[var(--ky-text)]">Settings and embed</h2>
          <div className="mt-3 grid gap-4 lg:grid-cols-2 xl:grid-cols-1">
            <Setting label="Title" htmlFor="lf-title">
              <input id="lf-title" className={INPUT} readOnly={readOnly} value={form.formTitle} maxLength={120} onChange={(e) => update({ formTitle: e.target.value })} />
            </Setting>
            <Setting label="Description" htmlFor="lf-desc">
              <textarea id="lf-desc" rows={2} className={cn(INPUT, "h-auto py-2")} readOnly={readOnly} value={form.formDescription} maxLength={500} onChange={(e) => update({ formDescription: e.target.value })} />
            </Setting>
            <Setting label="Button text" htmlFor="lf-button">
              <input id="lf-button" className={INPUT} readOnly={readOnly} value={form.buttonText} maxLength={40} onChange={(e) => update({ buttonText: e.target.value })} />
            </Setting>
            <Setting label="Header image (https link, optional)" htmlFor="lf-image">
              <input id="lf-image" className={INPUT} readOnly={readOnly} value={form.headerImage} placeholder="https://…" onChange={(e) => update({ headerImage: e.target.value.trim() })} />
            </Setting>
            <Setting label="Thank-you message" htmlFor="lf-thanks">
              <textarea id="lf-thanks" rows={2} className={cn(INPUT, "h-auto py-2")} readOnly={readOnly} value={form.successMessage} maxLength={500} onChange={(e) => update({ successMessage: e.target.value })} />
            </Setting>
            <Setting label="Thank-you page (optional)" htmlFor="lf-redirect">
              <input
                id="lf-redirect"
                type="url"
                inputMode="url"
                className={INPUT}
                readOnly={readOnly}
                value={form.redirectUrl}
                maxLength={500}
                placeholder="https://yourwebsite.com/thank-you"
                aria-describedby="lf-redirect-help"
                onChange={(e) => update({ redirectUrl: e.target.value.trim() })}
              />
              <p id="lf-redirect-help" className="text-xs text-[var(--ky-text-secondary)]">
                {form.redirectUrl ? "Visitors go to this page after they submit, instead of seeing the message." : "Send visitors to your own page after they submit, e.g. to count ad conversions. Empty: show the message."}
              </p>
              {form.redirectUrl && !/^https?:\/\/[^\s/]+\.[^\s]+$/i.test(form.redirectUrl) && (
                <p role="alert" className="text-xs text-[var(--ky-danger)]">Use a full link starting with https://</p>
              )}
            </Setting>
            <div className="grid gap-2">
              <KyraSelectField
                id="lf-cta"
                label="After submitting, show"
                options={CTA_OPTIONS}
                value={form.successCTA || "none"}
                onValueChange={(value) => update({ successCTA: value === "none" ? null : (value as TLeadForm["successCTA"]) })}
                disabled={readOnly}
              />
              {form.successCTA && (
                <input
                  aria-label="Button goes to"
                  className={INPUT}
                  readOnly={readOnly}
                  value={form.successCTADestination}
                  placeholder={form.successCTA === "open_website" ? "https://yourwebsite.com" : form.successCTA === "email" ? "sales@yourcompany.com" : "+91 98765 43210"}
                  onChange={(e) => update({ successCTADestination: e.target.value })}
                />
              )}
            </div>
            <KyraSelectField
              id="lf-owner"
              label="New leads go to"
              options={[{ value: "none", label: "Nobody (unassigned)" }, ...team]}
              value={form.ownerId || "none"}
              onValueChange={(value) => update({ ownerId: value === "none" ? null : value })}
              disabled={readOnly}
            />
            <div className="flex items-center justify-between gap-3 rounded-xl bg-[var(--ky-bg-surface-sunken)] px-3 py-2.5 text-sm">
              <span>
                <span className="font-medium text-[var(--ky-text)]">Lead source</span>
                <span className="block text-xs text-[var(--ky-text-secondary)]">Saved as “Web form” with this form’s name</span>
              </span>
            </div>
            <label className="flex items-center justify-between gap-3 rounded-xl bg-[var(--ky-bg-surface-sunken)] px-3 py-2.5 text-sm">
              <span>
                <span className="font-medium text-[var(--ky-text)]">Taking responses</span>
                <span className="block text-xs text-[var(--ky-text-secondary)]">{form.status ? "Live: the link and embed work" : "Off: visitors see that the form is closed"}</span>
              </span>
              <Switch checked={form.status} disabled={readOnly} onCheckedChange={(status) => update({ status })} className="data-[state=checked]:bg-[var(--ky-brand-solid)]" />
            </label>
          </div>

          <div className="mt-4 border-t border-[var(--ky-border)] pt-4">
            <p className={LABEL}>Share</p>
            {saved ? (
              <div className="mt-2 grid gap-2">
                <CopyRow icon={ExternalLink} label="Form link" value={formLink(saved.id)} />
                <CopyRow icon={Code2} label="Embed code" value={embedCode(saved.id)} code />
                {dirty && <p className="text-xs text-[var(--ky-warning)]">Save to publish your latest changes.</p>}
              </div>
            ) : (
              <p className="mt-1 text-sm text-[var(--ky-text-secondary)]">Create the form to get its link and embed code.</p>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

function Setting({ label, htmlFor, children }: { label: string; htmlFor: string; children: ReactNode }) {
  return (
    <div className="grid gap-1.5">
      <label htmlFor={htmlFor} className={LABEL}>
        {label}
      </label>
      {children}
    </div>
  );
}

function CopyRow({ icon: Icon, label, value, code }: { icon: LucideIcon; label: string; value: string; code?: boolean }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      toast.error("Couldn't copy. Select the text and copy it yourself.");
    }
  };
  return (
    <div className="rounded-xl border border-[var(--ky-border)] p-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ky-text)]">
          <Icon className="size-3.5" /> {label}
        </span>
        <button type="button" onClick={() => void copy()} className={cn(BUTTON, "h-7 px-2 text-xs")} aria-label={`Copy ${label.toLowerCase()}`}>
          {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />} {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <p className={cn("mt-1.5 break-all text-xs text-[var(--ky-text-secondary)]", code && "line-clamp-3 font-mono")}>{value}</p>
    </div>
  );
}

function FieldEditor({
  field,
  index,
  count,
  onChange,
  onMove,
  onRemove,
  onClose,
}: {
  field: TCustomField;
  index: number;
  count: number;
  onChange: (patch: Partial<TCustomField>) => void;
  onMove: (by: -1 | 1) => void;
  onRemove: () => void;
  onClose: () => void;
}) {
  const [option, setOption] = useState("");
  const addOption = () => {
    const text = option.trim();
    if (!text || field.options.includes(text)) return;
    onChange({ options: [...field.options, text] });
    setOption("");
  };
  return (
    <div role="group" aria-label={`Edit ${field.label || "field"}`} className="mt-2 grid gap-3 rounded-xl border border-[var(--ky-border)] bg-[var(--ky-bg-surface-sunken)] p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-[var(--ky-text-secondary)]">{FIELD_TYPE_LABELS[field.type]}</span>
        <div className="flex items-center">
          <button type="button" className={ICON_BUTTON} aria-label="Move up" disabled={index === 0} onClick={() => onMove(-1)}>
            <ArrowUp className="size-4" />
          </button>
          <button type="button" className={ICON_BUTTON} aria-label="Move down" disabled={index === count - 1} onClick={() => onMove(1)}>
            <ArrowDown className="size-4" />
          </button>
          <button type="button" className={cn(ICON_BUTTON, "hover:text-[var(--ky-danger)]")} aria-label="Remove field" onClick={onRemove}>
            <Trash2 className="size-4" />
          </button>
          <button type="button" className={ICON_BUTTON} aria-label="Done editing" onClick={onClose}>
            <X className="size-4" />
          </button>
        </div>
      </div>
      <Setting label={field.type === "checkbox" || field.type === "consent" ? "Text next to the box" : "Label"} htmlFor={`fe-label-${index}`}>
        <input id={`fe-label-${index}`} autoFocus className={INPUT} value={field.label} maxLength={80} onChange={(e) => onChange({ label: e.target.value })} />
      </Setting>
      {(field.type === "text" || field.type === "textarea" || field.type === "dropdown") && (
        <Setting label={field.type === "dropdown" ? "Prompt" : "Placeholder"} htmlFor={`fe-ph-${index}`}>
          <input id={`fe-ph-${index}`} className={INPUT} value={field.placeholder || ""} maxLength={120} onChange={(e) => onChange({ placeholder: e.target.value })} />
        </Setting>
      )}
      {field.type === "dropdown" && (
        <div className="grid gap-1.5">
          <span className={LABEL}>Choices</span>
          <ul className="flex flex-wrap gap-1.5">
            {field.options.map((choice) => (
              <li key={choice} className="inline-flex items-center gap-1 rounded-lg bg-[var(--ky-bg-surface)] py-1 pl-2.5 pr-1 text-xs text-[var(--ky-text)] ring-1 ring-[var(--ky-border)]">
                {choice}
                <button type="button" aria-label={`Remove ${choice}`} onClick={() => onChange({ options: field.options.filter((o) => o !== choice) })} className="grid size-5 place-items-center rounded hover:bg-[var(--ky-bg-surface-sunken)]">
                  <X className="size-3" />
                </button>
              </li>
            ))}
          </ul>
          <div className="flex gap-2">
            <input
              aria-label="New choice"
              className={INPUT}
              value={option}
              placeholder="Add a choice"
              onChange={(e) => setOption(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addOption();
                }
              }}
            />
            <button type="button" onClick={addOption} className={cn(BUTTON, "h-10")}>
              <Plus className="size-4" /> Add
            </button>
          </div>
        </div>
      )}
      {field.type !== "consent" ? (
        <label className="flex items-center justify-between gap-3 text-sm text-[var(--ky-text)]">
          {field.type === "checkbox" ? "Must be ticked" : "Required"}
          <Switch checked={field.required} onCheckedChange={(required) => onChange({ required })} className="data-[state=checked]:bg-[var(--ky-brand-solid)]" />
        </label>
      ) : (
        <p className="text-xs text-[var(--ky-text-secondary)]">Consent is always required: the form can't be sent without it.</p>
      )}
    </div>
  );
}
