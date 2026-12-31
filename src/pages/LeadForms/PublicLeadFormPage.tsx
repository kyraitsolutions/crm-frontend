import { CheckCircle2, Loader2, MessageCircle, Phone, Mail, ExternalLink, FileX2 } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useParams, useSearchParams } from "react-router-dom";

import { cn } from "@/lib/utils";

import { getPublicForm, submitPublicForm, type TPublicForm, type TSubmitError, type TSubmitResult } from "./lead-form.api";
import { LeadFormFields } from "./lead-form-fields";

// The lead form a website shows: /f/:formId (shared link) or /f/:formId?embed=1 (inside an
// iframe: no page background, no footer). ?theme=dark for dark sites. No sign-in.
//
// Inside an iframe it talks to the website's kyra-track.js (public/kyra-track.js, part of the
// embed code): "kyra-form-ready" → "kyra-form-context" (where the visitor came from, sent with
// the lead), "kyra-form-height" (fit the iframe), "kyra-form-redirect" (open the thank-you page).

/** Where the visitor came from, as far as this page can tell, plus what the website said. */
function visitTracking(embed: boolean, fromWebsite: Record<string, unknown> | null) {
  let timezone = "";
  try {
    timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
  } catch {
    /* no Intl */
  }
  const own = { language: navigator.language || "", timezone, screen: window.screen ? `${window.screen.width}x${window.screen.height}` : "" };
  if (fromWebsite) return { ...own, ...fromWebsite };
  // No tracking script on the website: inside an iframe we only know the page that embeds us
  // (often just its address); opened as a link, our own address (campaign tags included) and referrer.
  return embed ? { ...own, pageUrl: document.referrer || "" } : { ...own, pageUrl: window.location.href, referrer: document.referrer || "" };
}

const isHttp = (url?: string) => !!url && /^https?:\/\//i.test(url);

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
  const fromWebsite = useRef<Record<string, unknown> | null>(null);
  const websiteRedirects = useRef(false);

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

  // Inside an iframe: ask the website's kyra-track.js where the visitor came from. It loads
  // async, maybe after us, so ask a few times; it also says when it opens the thank-you page.
  useEffect(() => {
    if (!embed) return;
    const onMessage = (event: MessageEvent) => {
      if (event.source !== window.parent) return;
      const data = event.data as { type?: string; tracking?: unknown } | null;
      if (!data || typeof data !== "object") return;
      if (data.type === "kyra-form-context" && data.tracking && typeof data.tracking === "object") fromWebsite.current = data.tracking as Record<string, unknown>;
      if (data.type === "kyra-form-redirecting") websiteRedirects.current = true;
    };
    window.addEventListener("message", onMessage);
    let tries = 0;
    const ask = () => {
      if (fromWebsite.current || tries++ >= 6) return;
      window.parent?.postMessage({ type: "kyra-form-ready", formId }, "*");
    };
    ask();
    const timer = window.setInterval(ask, 1500);
    return () => {
      window.removeEventListener("message", onMessage);
      window.clearInterval(timer);
    };
  }, [embed, formId]);

  /** The thank-you page: this tab, or the website's tab when we're inside its iframe. */
  const openThankYouPage = (url: string) => {
    if (!embed) {
      window.location.assign(url);
      return;
    }
    window.parent?.postMessage({ type: "kyra-form-redirect", formId, url }, "*");
    // Without kyra-track.js on the website, try to move the whole tab ourselves; if the browser
    // refuses, the "Continue" link on the thank-you message does it.
    window.setTimeout(() => {
      if (websiteRedirects.current) return;
      try {
        if (window.top) window.top.location.href = url;
      } catch {
        /* blocked */
      }
    }, 600);
  };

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
      const result = await submitPublicForm(form.id, values, trap.current?.value || "", visitTracking(embed, fromWebsite.current));
      setDone(result);
      if (isHttp(result.redirectUrl)) openThankYouPage(result.redirectUrl!);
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
            {isHttp(done.redirectUrl) && (
              <a href={done.redirectUrl} target="_top" rel="noopener" className="mt-1 inline-flex items-center gap-1.5 text-sm font-medium text-ky-primary underline-offset-4 hover:underline">
                <Loader2 className="size-4 animate-spin" aria-hidden /> Taking you to the next page… Continue
              </a>
            )}
            {cta && !isHttp(done.redirectUrl) && (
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
