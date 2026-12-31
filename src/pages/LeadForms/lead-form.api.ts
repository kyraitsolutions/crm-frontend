import axios from "axios";

import { ApiService } from "@/services/api.service";

// Lead forms: the builder's API (signed in) and the public form a website shows (no sign-in).

export const FIELD_TYPES = ["text", "textarea", "email", "phone", "dropdown", "checkbox", "consent"] as const;
export type TFieldType = (typeof FIELD_TYPES)[number];

export type TCustomField = { label: string; key?: string; type: TFieldType; required: boolean; placeholder?: string; options: string[] };

/** A field as the public form shows it (built-ins included), in order. */
export type TPublicField = { key: string; label: string; type: TFieldType; required: boolean; placeholder: string; options: string[] };

export type TBuiltIns = { name: boolean; email: boolean; phoneNumber: boolean; company: boolean; message: boolean };

export type TLeadForm = {
  id: string;
  formTitle: string;
  formDescription: string;
  headerImage: string;
  formName: string;
  status: boolean;
  formFields: TBuiltIns & { customFields: TCustomField[] };
  successMessage: string;
  successCTA: "phone" | "whatsapp" | "sms" | "email" | "open_website" | null;
  successCTADestination: string;
  /** After a submission, send the visitor to this page (the website's thank-you page). Empty: show the message. */
  redirectUrl: string;
  buttonText: string;
  ownerId: string | null;
  fields: TPublicField[];
  submissions: number;
  lastSubmissionAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type TLeadFormInput = Omit<TLeadForm, "id" | "fields" | "submissions" | "lastSubmissionAt" | "createdAt" | "updatedAt" | "formName"> & { formName?: string };

export const EMPTY_FORM: TLeadFormInput = {
  formTitle: "Request a demo",
  formDescription: "Tell us how to reach you.",
  headerImage: "",
  status: true,
  formFields: { name: true, email: true, phoneNumber: true, company: true, message: false, customFields: [{ label: "I agree to be contacted about my request.", type: "consent", required: true, options: [] }] },
  successMessage: "Thanks! We'll be in touch soon.",
  successCTA: null,
  successCTADestination: "",
  redirectUrl: "",
  buttonText: "Request a demo",
  ownerId: null,
};

export const FIELD_TYPE_LABELS: Record<TFieldType, string> = {
  text: "Short text",
  textarea: "Long text",
  email: "Email",
  phone: "Phone",
  dropdown: "Dropdown",
  checkbox: "Checkbox",
  consent: "Consent checkbox",
};

/** The fields a visitor sees, in the server's order (lead-form.dto publicFields). */
export function previewFields(form: Pick<TLeadFormInput, "formFields">): TPublicField[] {
  const f = form.formFields;
  const out: TPublicField[] = [];
  const add = (key: string, label: string, type: TFieldType, required: boolean, placeholder = "") => out.push({ key, label, type, required, placeholder, options: [] });
  if (f.name) add("name", "Full name", "text", true, "Your name");
  if (f.email) add("email", "Work email", "email", false, "name@example.com");
  if (f.phoneNumber) add("phone", "Phone", "phone", false);
  if (f.company) add("company", "Company", "text", false, "Company name");
  f.customFields.forEach((c, i) =>
    out.push({ key: c.key || `custom_${i}`, label: c.label || "Untitled field", type: c.type, required: c.type === "consent" || c.required, placeholder: c.placeholder || "", options: c.type === "dropdown" ? c.options : [] }),
  );
  if (f.message) add("message", "Message", "textarea", false, "How can we help?");
  return out;
}

class LeadFormApi extends ApiService {
  list = (accountId: string) => this.get(`/account/${accountId}/forms`);
  one = (accountId: string, formId: string) => this.get(`/account/${accountId}/form/${formId}`);
  create = (accountId: string, form: TLeadFormInput) => this.post(`/account/${accountId}/form`, form);
  update = (accountId: string, formId: string, patch: Partial<TLeadFormInput>) => this.put(`/account/${accountId}/form/${formId}`, patch);
  remove = (accountId: string, formId: string) => this.delete(`/account/${accountId}/form/${formId}`);
}
export const leadFormApi = new LeadFormApi();

// ── Public (no sign-in, no auth cookie, no redirect on 401) ──

const publicHttp = axios.create({ baseURL: `${import.meta.env.VITE_API_URL}/api/public/forms`, timeout: 20_000 });

export type TPublicForm = { id: string; formTitle: string; formDescription: string; headerImage: string; buttonText: string; fields: TPublicField[] };
export type TSubmitResult = { successMessage: string; successCTA: TLeadForm["successCTA"]; successCTADestination: string; redirectUrl?: string };
export type TSubmitError = { message: string; fields: Record<string, string>; status: number };

export async function getPublicForm(formId: string): Promise<TPublicForm> {
  const { data } = await publicHttp.get(`/${encodeURIComponent(formId)}`);
  return data.result.doc;
}

/**
 * `tracking`: where the visitor came from (the website page around the form, campaign,
 * landing page), from the embed's kyra-track.js. The API adds their place and device.
 */
export async function submitPublicForm(formId: string, values: Record<string, unknown>, website = "", tracking?: Record<string, unknown>): Promise<TSubmitResult> {
  try {
    const { data } = await publicHttp.post(`/${encodeURIComponent(formId)}/submit`, { values, website, ...(tracking && { tracking }) });
    return data.result.doc;
  } catch (error) {
    const response = axios.isAxiosError(error) ? error.response : undefined;
    const body = response?.data as { responseMessage?: string; errors?: { fields?: Record<string, string> }[] } | undefined;
    throw {
      status: response?.status ?? 0,
      message: body?.responseMessage || (response ? "Something went wrong. Please try again." : "You seem to be offline. Check your connection and try again."),
      fields: body?.errors?.[0]?.fields ?? {},
    } satisfies TSubmitError;
  }
}

// ── Sharing ──

export const formLink = (formId: string, origin = window.location.origin) => `${origin}/f/${formId}`;
/**
 * The iframe, plus kyra-track.js: it tells the form which page of the website it's on and where
 * the visitor came from (campaign, landing page), fits the iframe to the form, and lets the form
 * open the thank-you page. Without the script the form still works, with less detail.
 */
export const embedCode = (formId: string, origin = window.location.origin) =>
  `<iframe src="${formLink(formId, origin)}?embed=1" title="Lead form" width="100%" height="720" style="border:0;max-width:640px" loading="lazy"></iframe>
<script src="${origin}/kyra-track.js" async></script>`;

/** The tracking script on its own, for every page of the website (and webhook users). */
export const trackingScript = (origin = window.location.origin) => `<script src="${origin}/kyra-track.js" async></script>`;
