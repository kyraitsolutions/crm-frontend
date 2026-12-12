import { LayoutTemplate } from "lucide-react";
import { enqueueSnackbar } from "notistack";
import { useEffect, useId, useState } from "react";

import { RichEmailEditor } from "@/components/email/editor/rich-email-editor";
import { KyraButton, KyraSelectField } from "@/components/kyra";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import type { ApiError } from "@/types";

import { emailMarketingService } from "../services/email-marketing.service";
import type { EmailTemplate } from "../types";
import { DIALOG, INPUT, MUTED } from "../ui/email-ui";

export const TEMPLATE_CATEGORIES = [
  { value: "general", label: "General" },
  { value: "promotion", label: "Promotion" },
  { value: "offer", label: "Offer" },
  { value: "newsletter", label: "Newsletter" },
  { value: "welcome", label: "Welcome" },
  { value: "follow-up", label: "Follow-up" },
  { value: "event", label: "Event" },
];

/** Older categories some templates still carry; shown, but no longer offered for new ones. */
const LEGACY_CATEGORIES = [
  { value: "marketing", label: "Marketing" },
  { value: "transactional", label: "Transactional" },
  { value: "lead-response", label: "Lead response" },
  { value: "thank-you", label: "Thank you" },
  { value: "notification", label: "Notification" },
  { value: "onboarding", label: "Onboarding" },
  { value: "reminder", label: "Reminder" },
];

export const templateCategoryLabel = (value?: string) =>
  [...TEMPLATE_CATEGORIES, ...LEGACY_CATEGORIES].find((c) => c.value === (value || "general"))?.label ?? value ?? "General";

type TProps = {
  open: boolean;
  onClose: () => void;
  accountId: string;
  /** Called after a save, with the saved template. */
  onCreated: (template?: EmailTemplate) => void;
  /** Edit this template instead of creating one. */
  template?: EmailTemplate | null;
};

/** Create or edit an email template with the shared rich editor (pictures, links, emoji, HTML). */
export function CreateTemplateDialog({ open, onClose, accountId, onCreated, template }: TProps) {
  const id = useId();
  const [form, setForm] = useState({ name: "", subject: "", preheader: "", category: "general", html: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [editorKey, setEditorKey] = useState(0);

  useEffect(() => {
    if (!open) return;
    setForm({
      name: template?.name ?? "",
      subject: template?.subject ?? "",
      preheader: template?.preheader ?? "",
      category: template?.category ?? "general",
      html: template?.html ?? "",
    });
    setErrors({});
    setEditorKey((k) => k + 1);
  }, [open, template]);

  // An older template keeps its category in the list so the field isn't blank.
  const categoryOptions = TEMPLATE_CATEGORIES.some((c) => c.value === form.category)
    ? TEMPLATE_CATEGORIES
    : [...TEMPLATE_CATEGORIES, { value: form.category, label: templateCategoryLabel(form.category) }];

  const set = (k: keyof typeof form, v: string) => {
    setForm((f) => ({ ...f, [k]: v }));
    setErrors((e) => ({ ...e, [k]: "" }));
  };

  const save = async () => {
    const next: Record<string, string> = {};
    if (!form.name.trim()) next.name = "Give the template a name.";
    if (!form.subject.trim()) next.subject = "Add a subject line.";
    if (!form.html.replace(/<[^>]*>|&nbsp;/g, "").trim() && !/<img/i.test(form.html)) next.html = "Write the email.";
    setErrors(next);
    if (Object.keys(next).length) return;
    setSaving(true);
    try {
      const body = { name: form.name.trim(), subject: form.subject.trim(), preheader: form.preheader.trim(), category: form.category, html: form.html };
      const tid = template ? String(template.id ?? template._id) : "";
      const res = tid ? await emailMarketingService.updateTemplate(accountId, tid, body) : await emailMarketingService.createTemplate(accountId, body);
      enqueueSnackbar(tid ? "Template saved" : "Template created", { variant: "success" });
      onCreated(res.data.doc as EmailTemplate);
    } catch (e) {
      enqueueSnackbar((e as ApiError)?.message || "Couldn't save the template.", { variant: "error" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className={cn(DIALOG, "flex max-h-[92vh] flex-col gap-0 p-0 sm:max-w-5xl")}>
        <DialogHeader className="border-b border-[var(--ky-border)] p-5">
          <DialogTitle className="flex items-center gap-2">
            <LayoutTemplate className="size-4" aria-hidden /> {template ? "Edit template" : "New template"}
          </DialogTitle>
          <DialogDescription>Save an email once and start any campaign or automation from it.</DialogDescription>
        </DialogHeader>
        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-5">
          <div className="grid gap-4 md:grid-cols-2">
            <Text id={`${id}-name`} label="Template name" value={form.name} onChange={(v) => set("name", v)} error={errors.name} placeholder="Christmas offer" />
            <KyraSelectField id={`${id}-cat`} label="Category" options={categoryOptions} value={form.category} onValueChange={(v) => set("category", v)} />
            <Text id={`${id}-subject`} label="Subject line" value={form.subject} onChange={(v) => set("subject", v)} error={errors.subject} placeholder="20% off for you, {{firstName}}" />
            <Text id={`${id}-pre`} label="Preview text" optional value={form.preheader} onChange={(v) => set("preheader", v)} placeholder="Ends 25 December" />
          </div>
          <div className="space-y-1.5">
            <p className="text-sm font-medium text-[var(--ky-text)]">Email</p>
            {errors.html && <p className="text-xs text-[var(--ky-danger)]">{errors.html}</p>}
            <RichEmailEditor key={editorKey} value={form.html} onChange={(v) => set("html", v)} accountId={accountId} label="Template email" invalid={!!errors.html} minHeight="min-h-[22rem]" />
          </div>
        </div>
        <DialogFooter className="border-t border-[var(--ky-border)] p-4">
          <KyraButton variant="ghost" onClick={onClose}>
            Cancel
          </KyraButton>
          <KyraButton onClick={() => void save()} loading={saving} loadingText="Saving…">
            {template ? "Save template" : "Create template"}
          </KyraButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Text({ id, label, value, onChange, error, placeholder, optional }: { id: string; label: string; value: string; onChange: (v: string) => void; error?: string; placeholder?: string; optional?: boolean }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="flex justify-between text-sm font-medium text-[var(--ky-text)]">
        {label}
        {optional && <span className={cn("text-xs font-normal", MUTED)}>Optional</span>}
      </label>
      <input id={id} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-invalid={!!error} aria-describedby={error ? `${id}-e` : undefined} className={INPUT} />
      {error && (
        <p id={`${id}-e`} className="text-xs text-[var(--ky-danger)]">
          {error}
        </p>
      )}
    </div>
  );
}

export default CreateTemplateDialog;
