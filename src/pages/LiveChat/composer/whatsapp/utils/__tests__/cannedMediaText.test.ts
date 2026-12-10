import { describe, expect, it } from "vitest";
import { cannedMediaText } from "../cannedMediaText";

describe("saved reply with media in a chat", () => {
  it("sends the text as the caption for image, video and document", () => {
    for (const type of ["image", "video", "document"]) {
      expect(cannedMediaText(type, " Hi Asha ", "Here is our price list")).toEqual({ caption: "Hi Asha\n\nHere is our price list", boxText: "" });
    }
  });

  it("keeps the text in the box for audio (WhatsApp audio has no caption)", () => {
    expect(cannedMediaText("audio", "Hi Asha", "Listen to this")).toEqual({ caption: "", boxText: "Hi Asha\n\nListen to this" });
    expect(cannedMediaText("audio", "", "")).toEqual({ caption: "", boxText: "" });
  });
});
