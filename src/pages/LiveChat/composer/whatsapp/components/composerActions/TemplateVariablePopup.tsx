import { AlertCircle, FileText, Image as ImageIcon, Link2, SendHorizontal, Ticket, Video } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import type { TTemplate } from "@/pages/Channels/whatsapp/types/templates";
import { getComponentText } from "@/pages/Channels/whatsapp/utils/template/template.utils";

import { fillTemplateText, validateTemplateValues, type TemplateParam } from "../../utils/templateParams";

/**
 * "Fill in the template" before it goes out: one field per value WhatsApp needs (header text or
 * media, body variables, dynamic link / coupon buttons), checked against WhatsApp's rules, with
 * a live preview. Send stays off until every field passes.
 */

interface ITemplateVariablePopupProps {
  open: boolean;
  template: TTemplate | null;
  variables: TemplateParam[];
  values: Record<string, string>;
  onChange: (variableId: string, value: string) => void;
  onClose: () => void;
  onSend: () => void;
}

const ICON: Record<TemplateParam["kind"], typeof FileText> = {
  text: FileText,
  image: ImageIcon,
  video: Video,
  document: FileText,
  url_suffix: Link2,
  coupon_code: Ticket,
};

const SECTION: Record<TemplateParam["component"], string> = { HEADER: "Header", BODY: "Message", BUTTON: "Buttons" };

export const TemplateVariablePopup = ({ open, template, variables, values, onChange, onClose, onSend }: ITemplateVariablePopupProps) => {
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [tried, setTried] = useState(false);

  useEffect(() => {
    if (open) {
      setTouched({});
      setTried(false);
    }
  }, [open, template?.id]);

  const errors = useMemo(() => validateTemplateValues(variables, values), [variables, values]);
  const errorCount = Object.keys(errors).length;
  const body = template ? getComponentText(template.components, "BODY") : "";
  const preview = fillTemplateText(body, "BODY", values);

  if (!template) return null;

  const send = () => {
    setTried(true);
    if (errorCount) {
      document.getElementById(`tpl-${Object.keys(errors)[0]}`)?.focus();
      return;
    }
    onSend();
  };

  const sections = (["HEADER", "BODY", "BUTTON"] as const)
    .map((section) => ({ section, items: variables.filter((v) => v.component === section) }))
    .filter((group) => group.items.length);

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="flex max-h-[90dvh] w-[calc(100%-2rem)] max-w-lg flex-col gap-0 overflow-hidden rounded-2xl border-[var(--ky-border)] bg-[var(--ky-bg-surface)] p-0 text-[var(--ky-text)]">
        <div className="border-b border-[var(--ky-border)] px-5 pb-4 pt-5">
          <DialogTitle className="pr-8 text-base font-semibold text-[var(--ky-text)]">Fill in the template</DialogTitle>
          <DialogDescription className="mt-1 text-[13px] text-[var(--ky-text-secondary)]">
            <span className="font-medium text-[var(--ky-text)]">{template.name.replace(/_/g, " ")}</span> needs {variables.length} value{variables.length === 1 ? "" : "s"} before WhatsApp will send it.
          </DialogDescription>
        </div>

        <form
          className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-4"
          onSubmit={(e) => {
            e.preventDefault();
            send();
          }}
        >
          {sections.map(({ section, items }) => (
            <fieldset key={section} className="space-y-3">
              <legend className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-[var(--ky-text-secondary)]">{SECTION[section]}</legend>
              {items.map((variable) => {
                const Icon = ICON[variable.kind];
                const error = (tried || touched[variable.id]) && errors[variable.id];
                const fieldId = `tpl-${variable.id}`;
                return (
                  <div key={variable.id}>
                    <label htmlFor={fieldId} className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-[var(--ky-text)]">
                      <Icon className="size-3.5 text-[var(--ky-text-secondary)]" aria-hidden />
                      {variable.label}
                      <span className="text-[var(--ky-danger,#dc2626)]" aria-hidden>
                        *
                      </span>
                    </label>
                    <input
                      id={fieldId}
                      value={values[variable.id] ?? ""}
                      onChange={(e) => onChange(variable.id, e.target.value)}
                      onBlur={() => setTouched((prev) => ({ ...prev, [variable.id]: true }))}
                      placeholder={variable.example ? `e.g. ${variable.example}` : "Enter a value"}
                      inputMode={variable.kind === "image" || variable.kind === "video" || variable.kind === "document" ? "url" : undefined}
                      maxLength={variable.kind === "coupon_code" ? 15 : undefined}
                      aria-invalid={Boolean(error) || undefined}
                      aria-describedby={error ? `${fieldId}-error` : variable.hint ? `${fieldId}-hint` : undefined}
                      className={cn(
                        "h-10 w-full rounded-xl border bg-[var(--ky-bg-surface)] px-3 text-sm text-[var(--ky-text)] outline-none placeholder:text-[var(--ky-text-secondary)] focus:ring-2 focus:ring-[color-mix(in_oklab,var(--ky-brand-solid)_18%,transparent)]",
                        error ? "border-[var(--ky-danger,#dc2626)]" : "border-[var(--ky-border)] focus:border-[var(--ky-brand-solid)]",
                      )}
                    />
                    {error ? (
                      <p id={`${fieldId}-error`} className="mt-1 flex items-center gap-1 text-xs text-[var(--ky-danger,#dc2626)]">
                        <AlertCircle className="size-3" aria-hidden /> {error}
                      </p>
                    ) : (
                      variable.hint && (
                        <p id={`${fieldId}-hint`} className="mt-1 text-xs text-[var(--ky-text-secondary)]">
                          {variable.hint}
                        </p>
                      )
                    )}
                  </div>
                );
              })}
            </fieldset>
          ))}

          {body && (
            <div className="rounded-xl bg-[var(--ky-chat-bg,var(--ky-bg-surface-sunken))] p-3">
              <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-[var(--ky-text-secondary)]">Preview</p>
              <p className="whitespace-pre-wrap rounded-lg rounded-tr-none border border-[var(--ky-chat-border)] bg-[var(--ky-chat-out)] p-3 text-sm text-[var(--ky-chat-text)] shadow-[var(--ky-chat-shadow)]">{preview}</p>
            </div>
          )}
          <button type="submit" hidden aria-hidden tabIndex={-1} />
        </form>

        <div className="flex items-center justify-between gap-3 border-t border-[var(--ky-border)] px-5 py-3">
          <p className="text-xs text-[var(--ky-text-secondary)]" aria-live="polite">
            {errorCount ? `${errorCount} field${errorCount === 1 ? "" : "s"} left` : "Ready to send"}
          </p>
          <div className="flex gap-2">
            <button type="button" onClick={onClose} className="h-9 rounded-xl px-4 text-sm font-medium text-[var(--ky-text)] hover:bg-[var(--ky-bg-surface-sunken)]">
              Cancel
            </button>
            <button
              type="button"
              onClick={send}
              aria-disabled={errorCount > 0}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[var(--ky-brand-solid)] px-4 text-sm font-semibold text-[var(--ky-brand-on-solid)] transition-opacity aria-disabled:opacity-50"
            >
              <SendHorizontal className="size-4" /> Send template
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
