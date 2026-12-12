import type { TTemplate, TTemplateComponent } from "@/pages/Channels/whatsapp/types/templates";
import type { TOutgoingMessage } from "./buildOutgoingMessage";
import { fillTemplateText, getTemplateParams } from "./templateParams";

/** The bubble shown while a template is sending: its text with the values filled in. */
export const buildTemplateOutgoingMessage = (template: TTemplate, variables: Record<string, string>): TOutgoingMessage => {
  const components = [];
  const find = (type: string) => template.components.find((component) => component?.type === type) as (TTemplateComponent & Record<string, any>) | undefined;

  const header = find("HEADER");
  const body = find("BODY");
  const footer = find("FOOTER");
  const buttons = find("BUTTONS");
  const params = getTemplateParams(template);

  const media = params.find((p) => p.id === "HEADER:media");
  if (media) {
    const link = variables[media.id] ?? "";
    components.push({
      type: "HEADER",
      format: String(header?.format || "").toUpperCase(),
      parameters: [{ type: media.kind, [media.kind]: { link } }],
    });
  } else if (header?.text) {
    components.push({
      type: "HEADER",
      text: fillTemplateText(header.text, "HEADER", variables),
      parameters: params.filter((p) => p.component === "HEADER").map((p) => ({ type: "text", text: variables[p.id] ?? "" })),
    });
  }

  if (body?.text) {
    components.push({
      type: "BODY",
      text: fillTemplateText(body.text, "BODY", variables),
      parameters: params.filter((p) => p.component === "BODY").map((p) => ({ type: "text", text: variables[p.id] ?? "" })),
    });
  }

  if (footer?.text) {
    components.push({ type: "FOOTER", text: footer.text });
  }

  if (buttons) {
    components.push({ type: "BUTTONS", buttons: buttons.buttons });
  }

  return {
    type: "template",
    payload: {
      name: template.name,
      language: template.language,
      category: template.category,
      components,
    },
  };
};
