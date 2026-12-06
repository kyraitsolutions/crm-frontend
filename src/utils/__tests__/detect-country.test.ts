import { afterEach, describe, expect, it, vi } from "vitest";

// Fresh module per test: detectCountry caches its answer.
const load = async () => (await import("../detect-country")).detectCountry;
const zone = (timeZone: string) =>
  vi.spyOn(Intl.DateTimeFormat.prototype, "resolvedOptions").mockReturnValue({ timeZone } as Intl.ResolvedDateTimeFormatOptions);
const languages = (list: string[]) => vi.spyOn(navigator, "languages", "get").mockReturnValue(list);

describe("detectCountry", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.resetModules();
    sessionStorage.clear();
  });

  it("uses the time zone, including old names browsers still report", async () => {
    zone("Asia/Calcutta");
    languages(["en-US"]); // a US language setting must not beat an Indian time zone
    expect(await (await load())()).toBe("IN");
  });

  it("maps other zones", async () => {
    zone("Asia/Dubai");
    expect(await (await load())()).toBe("AE");
  });

  it("falls back to the language region, then to the default", async () => {
    zone("UTC");
    languages(["en-GB"]);
    expect(await (await load())()).toBe("GB");

    vi.resetModules();
    sessionStorage.clear();
    languages(["en"]);
    expect(await (await load())("IN")).toBe("IN");
  });
});
