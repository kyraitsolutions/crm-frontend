import type { TTemplate } from "@/pages/Channels/whatsapp/types/templates";

/**
 * Everything a template needs filled in before WhatsApp will send it, and the Meta payload
 * built from those values. One place, so the form, the check and the payload never disagree.
 *
 *  - Header: text variables, or the media (image / video / document) for a media header.
 *  - Body: text variables, each asked once even if used twice.
 *  - Buttons: the end of a dynamic URL, the code of a copy-code button.
 *
 * Stored templates say parameterFormat "NAMED" or "POSITIONAL" (older data: "Name"/"Number").
 * Named templates must send `parameter_name` with each value, or WhatsApp rejects them.
 */

export type TemplateParamKind = "text" | "image" | "video" | "document" | "url_suffix" | "coupon_code";

export type TemplateParam = {
  /** Key in the values map: "HEADER:1", "BODY:first_name", "HEADER:media", "BUTTON:0". */
  id: string;
  component: "HEADER" | "BODY" | "BUTTON";
  kind: TemplateParamKind;
  /** The variable's own name ("1", "first_name"); for buttons, the button index. */
  key: string;
  label: string;
  hint?: string;
  example: string;
  /** A sensible value to start from (the template's own header media). */
  defaultValue?: string;
  buttonIndex?: number;
};

type Loose = Record<string, any>;

export const isNamedFormat = (template: Pick<TTemplate, "parameterFormat">) =>
  /^name/i.test(String(template.parameterFormat || ""));

const VARIABLE = /{{\s*([^{}]+?)\s*}}/g;

/** Variables in the order they first appear, each once. */
export function variablesIn(text?: string): string[] {
  const seen = new Set<string>();
  for (const match of String(text || "").matchAll(VARIABLE)) seen.add(match[1].trim());
  return [...seen];
}

const MEDIA_FORMATS = { IMAGE: "image", VIDEO: "video", DOCUMENT: "document" } as const;

const component = (template: TTemplate, type: string) =>
  (template.components as Loose[]).find((c) => String(c?.type).toUpperCase() === type);

const humanize = (key: string) => key.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());

/** Why the inbox can't send this template, or null when it can. */
export function unsupportedReason(template: TTemplate): string | null {
  const header = component(template, "HEADER");
  if (String(header?.format || "").toUpperCase() === "LOCATION") {
    return "Templates with a location header can't be sent from the inbox yet.";
  }
  if (component(template, "CAROUSEL")) {
    return "Carousel templates can't be sent from the inbox yet. Use a broadcast instead.";
  }
  return null;
}

export function getTemplateParams(template: TTemplate): TemplateParam[] {
  const params: TemplateParam[] = [];
  const named = isNamedFormat(template);

  const header = component(template, "HEADER");
  const headerFormat = String(header?.format || (header?.text ? "TEXT" : "")).toUpperCase();
  if (header && headerFormat in MEDIA_FORMATS) {
    const kind = MEDIA_FORMATS[headerFormat as keyof typeof MEDIA_FORMATS];
    const stored = header.media?.link || header.example?.header_handle?.[0] || "";
    params.push({
      id: "HEADER:media",
      component: "HEADER",
      kind,
      key: "media",
      label: `Header ${kind}`,
      hint: `A public https link to the ${kind}.`,
      example: "https://…",
      defaultValue: header.media?.link || undefined,
      ...(stored && !header.media?.link ? { example: stored } : {}),
    });
  } else if (header?.text) {
    const examples: Loose = header.example ?? {};
    variablesIn(header.text).forEach((key, index) => {
      params.push({
        id: `HEADER:${key}`,
        component: "HEADER",
        kind: "text",
        key,
        label: named ? `Header · ${humanize(key)}` : `Header · variable {{${key}}}`,
        example: named
          ? examples.header_text_named_params?.find((p: Loose) => p.param_name === key)?.example ?? ""
          : examples.header_text?.[index] ?? "",
      });
    });
  }

  const body = component(template, "BODY");
  if (body?.text) {
    const examples: Loose = body.example ?? {};
    variablesIn(body.text).forEach((key) => {
      params.push({
        id: `BODY:${key}`,
        component: "BODY",
        kind: "text",
        key,
        label: named ? humanize(key) : `Variable {{${key}}}`,
        example: named
          ? examples.body_text_named_params?.find((p: Loose) => p.param_name === key)?.example ?? ""
          : examples.body_text?.[0]?.[Number(key) - 1] ?? "",
      });
    });
  }

  const buttons: Loose[] = component(template, "BUTTONS")?.buttons ?? [];
  buttons.forEach((button, index) => {
    const type = String(button?.type || "").toUpperCase();
    const example = Array.isArray(button?.example) ? String(button.example[0] ?? "") : String(button?.example ?? "");
    if (type === "URL" && /{{\s*[^{}]+\s*}}/.test(String(button?.url || ""))) {
      params.push({
        id: `BUTTON:${index}`,
        component: "BUTTON",
        kind: "url_suffix",
        key: String(index),
        buttonIndex: index,
        label: `Button “${button.text || "Link"}” · end of link`,
        hint: `Added to ${String(button.url).replace(VARIABLE, "…")}`,
        example,
      });
    } else if (type === "COPY_CODE") {
      params.push({
        id: `BUTTON:${index}`,
        component: "BUTTON",
        kind: "coupon_code",
        key: String(index),
        buttonIndex: index,
        label: `Button “${button.text || "Copy code"}” · code`,
        hint: "Up to 15 characters.",
        example,
      });
    }
  });

  return params;
}

/** Starting values: the template's header media, and the customer's name where asked for. */
export function initialTemplateValues(params: TemplateParam[], context: { customerName?: string } = {}) {
  const values: Record<string, string> = {};
  for (const param of params) {
    if (param.defaultValue) values[param.id] = param.defaultValue;
    else if (param.kind === "text" && context.customerName && /^(customer_?)?(first_?)?name$|^customer$/i.test(param.key)) {
      values[param.id] = param.key.toLowerCase().includes("first") ? context.customerName.split(/\s+/)[0] : context.customerName;
    } else values[param.id] = "";
  }
  return values;
}

/** WhatsApp's rules per parameter; an empty map means ready to send. */
export function validateTemplateValues(params: TemplateParam[], values: Record<string, string>) {
  const errors: Record<string, string> = {};
  for (const param of params) {
    const value = String(values[param.id] ?? "");
    const trimmed = value.trim();
    if (!trimmed) {
      errors[param.id] = "Required";
      continue;
    }
    switch (param.kind) {
      case "image":
      case "video":
      case "document":
        if (!/^https:\/\/\S+$/i.test(trimmed)) errors[param.id] = "Use a public link starting with https://";
        break;
      case "url_suffix":
        if (/\s/.test(trimmed)) errors[param.id] = "No spaces in a link";
        break;
      case "coupon_code":
        if (trimmed.length > 15) errors[param.id] = "15 characters at most";
        break;
      default:
        if (param.component === "HEADER" && trimmed.length > 60) errors[param.id] = "Header values can be 60 characters at most";
        else if (/[\n\t]/.test(value) || / {5,}/.test(value)) errors[param.id] = "No line breaks, tabs or long runs of spaces";
        else if (trimmed.length > 1024) errors[param.id] = "Too long";
    }
  }
  return errors;
}

/** The send payload for our API (Meta's template object, plus who it goes to). */
export function buildTemplateSendPayload(phoneNumber: string, template: TTemplate, values: Record<string, string>) {
  const named = isNamedFormat(template);
  const params = getTemplateParams(template);
  const textParam = (p: TemplateParam) => ({
    type: "text",
    text: String(values[p.id] ?? "").trim(),
    ...(named ? { parameter_name: p.key } : {}),
  });

  const components: Loose[] = [];

  const headerParams = params.filter((p) => p.component === "HEADER");
  if (headerParams.length) {
    components.push({
      type: "header",
      parameters: headerParams.map((p) =>
        p.kind === "text" ? textParam(p) : { type: p.kind, [p.kind]: { link: String(values[p.id] ?? "").trim() } },
      ),
    });
  }

  const bodyParams = params.filter((p) => p.component === "BODY");
  if (bodyParams.length) {
    // Positional values go in {{1}}, {{2}}… order whatever order the text uses them in.
    const ordered = named ? bodyParams : [...bodyParams].sort((a, b) => Number(a.key) - Number(b.key));
    components.push({ type: "body", parameters: ordered.map(textParam) });
  }

  for (const p of params.filter((param) => param.component === "BUTTON")) {
    const value = String(values[p.id] ?? "").trim();
    components.push(
      p.kind === "coupon_code"
        ? { type: "button", sub_type: "copy_code", index: String(p.buttonIndex), parameters: [{ type: "coupon_code", coupon_code: value }] }
        : { type: "button", sub_type: "url", index: String(p.buttonIndex), parameters: [{ type: "text", text: value }] },
    );
  }

  return {
    to: phoneNumber,
    type: "template",
    template: {
      name: template.name,
      parameter_format: named ? "NAMED" : "POSITIONAL",
      language: { code: template.language },
      components,
    },
  };
}

/** Template text with the values put in, for previews and the sent bubble. */
export function fillTemplateText(text: string | undefined, component: "HEADER" | "BODY", values: Record<string, string>) {
  return String(text || "").replace(VARIABLE, (whole, key: string) => {
    const value = values[`${component}:${key.trim()}`];
    return value?.trim() ? value : whole;
  });
}
