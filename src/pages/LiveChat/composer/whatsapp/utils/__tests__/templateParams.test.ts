import { describe, expect, it } from "vitest";

import type { TTemplate } from "@/pages/Channels/whatsapp/types/templates";
import {
  buildTemplateSendPayload,
  fillTemplateText,
  getTemplateParams,
  initialTemplateValues,
  unsupportedReason,
  validateTemplateValues,
} from "../templateParams";

const make = (parameterFormat: string, components: unknown[]) =>
  ({ id: "t1", name: "order_update", language: "en_US", category: "UTILITY", parameterFormat, components }) as unknown as TTemplate;

describe("template parameters", () => {
  it("a template without variables needs nothing and sends as is", () => {
    const template = make("POSITIONAL", [{ type: "BODY", text: "Thanks for writing to us!" }]);
    expect(getTemplateParams(template)).toEqual([]);
    expect(buildTemplateSendPayload("919800000000", template, {}).template.components).toEqual([]);
  });

  it("named templates send parameter_name, each variable once", () => {
    const template = make("NAMED", [
      { type: "BODY", text: "Hi {{first_name}}, order {{order_id}} is on its way, {{first_name}}!", example: { body_text_named_params: [{ param_name: "first_name", example: "John" }] } },
    ]);
    const params = getTemplateParams(template);
    expect(params.map((p) => p.id)).toEqual(["BODY:first_name", "BODY:order_id"]);
    expect(params[0].example).toBe("John");

    const payload = buildTemplateSendPayload("91", template, { "BODY:first_name": "Asha", "BODY:order_id": "A-12" });
    expect(payload.template.parameter_format).toBe("NAMED");
    expect(payload.template.components).toEqual([
      {
        type: "body",
        parameters: [
          { type: "text", text: "Asha", parameter_name: "first_name" },
          { type: "text", text: "A-12", parameter_name: "order_id" },
        ],
      },
    ]);
    expect(fillTemplateText(template.components[0] && (template.components[0] as { text: string }).text, "BODY", { "BODY:first_name": "Asha", "BODY:order_id": "A-12" })).toBe(
      "Hi Asha, order A-12 is on its way, Asha!",
    );
  });

  it("positional values go out in {{1}}, {{2}} order with examples", () => {
    const template = make("POSITIONAL", [{ type: "BODY", text: "{{2}} for {{1}}", example: { body_text: [["Asha", "Invoice"]] } }]);
    const params = getTemplateParams(template);
    expect(params.map((p) => [p.id, p.example])).toEqual([
      ["BODY:2", "Invoice"],
      ["BODY:1", "Asha"],
    ]);
    const payload = buildTemplateSendPayload("91", template, { "BODY:1": "Ravi", "BODY:2": "Receipt" });
    expect(payload.template.components[0].parameters.map((p: { text: string }) => p.text)).toEqual(["Ravi", "Receipt"]);
    expect(payload.template.components[0].parameters[0]).not.toHaveProperty("parameter_name");
  });

  it("asks for header media, dynamic link and coupon code, and builds them", () => {
    const template = make("POSITIONAL", [
      { type: "HEADER", format: "IMAGE", media: { link: "https://cdn.test/banner.png" } },
      { type: "BODY", text: "Your offer is ready" },
      { type: "BUTTONS", buttons: [{ type: "URL", text: "Open", url: "https://shop.test/o/{{1}}", example: ["abc"] }, { type: "COPY_CODE", text: "Copy", example: "SAVE10" }] },
    ]);
    const params = getTemplateParams(template);
    expect(params.map((p) => p.kind)).toEqual(["image", "url_suffix", "coupon_code"]);

    const values = initialTemplateValues(params);
    expect(values["HEADER:media"]).toBe("https://cdn.test/banner.png");
    expect(Object.keys(validateTemplateValues(params, values))).toEqual(["BUTTON:0", "BUTTON:1"]);

    values["BUTTON:0"] = "xyz";
    values["BUTTON:1"] = "SAVE10";
    expect(validateTemplateValues(params, values)).toEqual({});
    expect(buildTemplateSendPayload("91", template, values).template.components).toEqual([
      { type: "header", parameters: [{ type: "image", image: { link: "https://cdn.test/banner.png" } }] },
      { type: "button", sub_type: "url", index: "0", parameters: [{ type: "text", text: "xyz" }] },
      { type: "button", sub_type: "copy_code", index: "1", parameters: [{ type: "coupon_code", coupon_code: "SAVE10" }] },
    ]);
  });

  it("checks values against WhatsApp's rules", () => {
    const template = make("NAMED", [
      { type: "HEADER", format: "VIDEO" },
      { type: "BODY", text: "Hi {{name}}" },
      { type: "BUTTONS", buttons: [{ type: "COPY_CODE", text: "Copy" }] },
    ]);
    const params = getTemplateParams(template);
    const errors = validateTemplateValues(params, { "HEADER:media": "http://insecure.test/v.mp4", "BODY:name": "Line\nbreak", "BUTTON:0": "WAY-TOO-LONG-CODE-1" });
    expect(errors).toEqual({
      "HEADER:media": expect.stringMatching(/https/),
      "BODY:name": expect.stringMatching(/line breaks/),
      "BUTTON:0": expect.stringMatching(/15/),
    });
    expect(validateTemplateValues(params, {})).toEqual({ "HEADER:media": "Required", "BODY:name": "Required", "BUTTON:0": "Required" });
  });

  it("fills the customer's name, never example values", () => {
    const template = make("NAMED", [{ type: "BODY", text: "Hi {{first_name}}, about {{product}}", example: { body_text_named_params: [{ param_name: "product", example: "Sofa" }] } }]);
    expect(initialTemplateValues(getTemplateParams(template), { customerName: "Asha Rao" })).toEqual({ "BODY:first_name": "Asha", "BODY:product": "" });
  });

  it("says why location-header and carousel templates can't go from the inbox", () => {
    expect(unsupportedReason(make("NAMED", [{ type: "HEADER", format: "LOCATION" }]))).toMatch(/location/);
    expect(unsupportedReason(make("NAMED", [{ type: "CAROUSEL", cards: [] }]))).toMatch(/Carousel/);
    expect(unsupportedReason(make("NAMED", [{ type: "BODY", text: "Hi" }]))).toBeNull();
  });
});
