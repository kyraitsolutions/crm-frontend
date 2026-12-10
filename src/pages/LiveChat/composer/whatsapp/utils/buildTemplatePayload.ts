import type { TTemplate } from "@/pages/Channels/whatsapp/types/templates";
import { buildTemplateSendPayload } from "./templateParams";

interface BuildTemplatePayloadParams {
  phoneNumber: string;
  template: TTemplate;
  variables: Record<string, string>;
}

/** Header (text or media), body and button parameters; see templateParams. */
export const buildTemplatePayload = ({ phoneNumber, template, variables }: BuildTemplatePayloadParams) =>
  buildTemplateSendPayload(phoneNumber, template, variables);
