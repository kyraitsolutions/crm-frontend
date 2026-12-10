import { describe, expect, it, vi } from "vitest";

vi.mock("react-quill-new", () => ({ default: () => null }));

import { inlineImageProblem, isDriveUrl, normalizeLink } from "../inline-image";
import { inlineQuillClasses, isDesignedHtml } from "../rich-email-editor";

const file = (type: string, size: number) => new File([new Uint8Array(size)], "pic", { type });

describe("email editor helpers", () => {
  it("accepts only small PNG/JPG/GIF/WebP pictures", () => {
    expect(inlineImageProblem(file("image/png", 1000))).toBeNull();
    expect(inlineImageProblem(file("image/svg+xml", 1000))).toMatch(/PNG, JPG/);
    expect(inlineImageProblem(file("image/jpeg", 3 * 1024 * 1024))).toMatch(/2 MB/);
  });

  it("recognises Google Drive and Docs links only over https", () => {
    expect(isDriveUrl("https://drive.google.com/file/d/abc/view")).toBe(true);
    expect(isDriveUrl("https://docs.google.com/spreadsheets/d/abc")).toBe(true);
    expect(isDriveUrl("http://drive.google.com/file/d/abc")).toBe(false);
    expect(isDriveUrl("https://drive.google.com.evil.io/x")).toBe(false);
    expect(isDriveUrl("not a link")).toBe(false);
  });

  it("fixes up links and refuses unsafe ones", () => {
    expect(normalizeLink("kyracrm.com/pricing")).toBe("https://kyracrm.com/pricing");
    expect(normalizeLink("sales@kyracrm.com")).toBe("mailto:sales@kyracrm.com");
    expect(normalizeLink("javascript:alert(1)")).toBeNull();
    expect(normalizeLink("localhost")).toBeNull();
    expect(normalizeLink("  ")).toBeNull();
  });

  it("spots designed HTML that the visual editor would flatten", () => {
    expect(isDesignedHtml('<table><tr><td>Hi</td></tr></table>')).toBe(true);
    expect(isDesignedHtml('<p style="color:red">Hi</p>')).toBe(true);
    expect(isDesignedHtml("<p>Hi <strong>there</strong></p>")).toBe(false);
  });

  it("turns editor classes into inline styles inboxes understand", () => {
    const out = inlineQuillClasses('<p class="ql-align-center">Hi</p><p class="ql-indent-2">x</p>');
    expect(out).toContain('style="text-align:center"');
    expect(out).toContain('style="padding-left:6em"');
    expect(out).not.toContain("ql-");
  });
});
