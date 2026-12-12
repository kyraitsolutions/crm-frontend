import { CheckCircle2, Loader2, MessageCircle, Phone, Mail, ExternalLink, FileX2 } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useParams, useSearchParams } from "react-router-dom";

import { cn } from "@/lib/utils";

import { getPublicForm, submitPublicForm, type TPublicForm, type TSubmitError, type TSubmitResult } from "./lead-form.api";
import { LeadFormFields } from "./lead-form-fields";

// The lead form a website shows: /f/:formId (shared link) or /f/:formId?embed=1 (inside an
// iframe: no page background, no footer). ?theme=dark for dark sites. No sign-in.

const ctaFor = (result: TSubmitResult) => {
  const to = result.successCTADestination.trim();
  if (!result.successCTA || !to) return null;
  const digits = to.replace(/[^\d+]/g, "");
  switch (result.successCTA) {
    case "whatsapp":
      return { label: "Chat on WhatsApp", href: `https://wa.me/${digits.replace(/^\+/, "")}`, icon: MessageCircle };
    case "phone":
      return { label: "Call us", href: `tel:${digits}`, icon: Phone };
    case "sms":
      return { label: "Send a text", href: `sms:${digits}`, icon: MessageCircle };
    case "email":
      return { label: "Email us", href: `mailto:${to}`, icon: Mail };
    case "open_website":
      return /^https?:\/\//i.test(to) ? { label: "Continue", href: to, icon: ExternalLink } : null;
    default:
      return null;
  }
};

export default function PublicLeadFormPage() {
  const { formId = "" } = useParams();
  const [params] = useSearchParams();
  const embed = params.get("embed") === "1";
  const dark = params.get("theme") === "dark";

  const [form, setForm] = useState<TPublicForm | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [values, setValues] = useState<Record<string, unknown>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState<TSubmitResult | null>(null);
  const trap = useRef<HTMLInputElement>(null);
  const top = useRef<HTMLDivElement>(null);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
  }, [dark]);

  useEffect(() => {
    let cancelled = false;
    getPublicForm(formId)
      .then((doc) => {
        if (cancelled) return;
        setForm(doc);
        document.title = doc.formTitle;
      })
      .catch((error) => {
        if (cancelled) return;
        const status = error?.response?.status;
        setLoadError(status === 404 ? error?.response?.data?.responseMessage || "This form isn't available." : "The form couldn't be loaded. Please refresh the page.");
      });
    return () => {
      cancelled = true;
    };
  }, [formId]);

  // Inside an iframe, tell the host page our height so it can fit us (optional for the site).
  useEffect(() => {
    if (!embed || !top.current || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => window.parent?.postMessage({ type: "kyra-form-height", formId, height: document.documentElement.scrollHeight }, "*"));
    observer.observe(top.current);
    return () => observer.disconnect();
  }, [embed, formId, form, done]);

  const onChange = (key: string, value: unknown) => {
    setValues((v) => ({ ...v, [key]: value }));
    if (errors[key]) setErrors(({ [key]: _gone, ...rest }) => rest);
  };

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!form || sending) return;
    setSending(true);
    setFormError(null);
    try {
      setDone(await submitPublicForm(form.id, values, trap.current?.value || ""));
    } catch (raw) {
      const error = raw as TSubmitError;
      setErrors(error.fields);
      setFormError(Object.keys(error.fields).length ? "Please check the highlighted fields." : error.message);
      const first = Object.keys(error.fields)[0];
      if (first) document.getElementById(`pf-${first}`)?.focus();
    } finally {
      setSending(false);
    }
  };

  const cta = done && ctaFor(done);

  return (
    <div className={cn("min-h-dvh font-ky-body text-ky-text", embed ? "bg-transparent" : "bg-ky-bg-canvas px-4 py-8 sm:py-14")}>
      <div ref={top} className={cn("mx-auto w-full max-w-xl", !embed && "rounded-2xl border border-ky-border bg-ky-bg-surface shadow-sm")}>
        {!form && !loadError && (
          <div className="flex items-center justify-center gap-2 p-10 text-sm text-ky-text-secondary" role="status">
            <Loader2 className="size-4 animate-spin" /> Loading the form…
          </div>
        )}

        {loadError && (
          <div className="flex flex-col items-center gap-3 p-10 text-center">
            <span className="grid size-12 place-items-center rounded-full bg-ky-bg-surface-sunken text-ky-text-secondary">
              <FileX2 className="size-6" />
            </span>
            <p className="text-base font-semibold">{loadError}</p>
          </div>
        )}

        {form && done && (
          <div className="flex flex-col items-center gap-3 p-8 text-center sm:p-10" role="status" aria-live="polite">
            <span className="grid size-12 place-items-center rounded-full bg-ky-success-bg text-ky-success">
              <CheckCircle2 className="size-6" />
            </span>
            <p className="text-lg font-semibold">{done.successMessage}</p>
            {cta && (
              <a href={cta.href} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex h-10 items-center gap-2 rounded-lg bg-ky-primary px-4 text-sm font-semibold text-ky-primary-foreground hover:bg-ky-primary-hover">
                <cta.icon className="size-4" /> {cta.label}
              </a>
            )}
          </div>
        )}

        {form && !done && (
          <form noValidate onSubmit={onSubmit} className="flex flex-col">
            {form.headerImage && <img src={form.headerImage} alt="" className="h-40 w-full rounded-t-2xl object-cover sm:h-48" />}
            <div className={cn("flex flex-col gap-5", embed ? "p-1" : "p-6 sm:p-8")}>
              <div>
                <h1 className="font-ky-heading text-xl font-semibold leading-7 sm:text-2xl">{form.formTitle}</h1>
                {form.formDescription && <p className="mt-1 text-sm leading-5 text-ky-text-secondary">{form.formDescription}</p>}
              </div>
              <LeadFormFields fields={form.fields} values={values} errors={errors} onChange={onChange} idPrefix="pf" />
              {/* Bots fill this; people never see it. */}
              <input ref={trap} name="website" tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px] size-px opacity-0" />
              {formError && (
                <p role="alert" className="rounded-lg bg-ky-danger-bg px-3 py-2 text-sm text-ky-danger">
                  {formError}
                </p>
              )}
              <button
                type="submit"
                disabled={sending}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-[10px] bg-ky-primary px-5 text-sm font-semibold text-ky-primary-foreground outline-none hover:bg-ky-primary-hover focus-visible:ring-[3px] focus-visible:ring-ky-ring disabled:opacity-70 sm:self-start"
              >
                {sending && <Loader2 className="size-4 animate-spin" />}
                {form.buttonText || "Submit"}
              </button>
            </div>
          </form>
        )}
      </div>
      {!embed && <p className="mt-4 text-center text-xs text-ky-text-secondary">Powered by Kyra CRM</p>}
    </div>
  );
}
