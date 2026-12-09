import { afterEach, describe, expect, it, vi } from "vitest";

import { formatCompact, formatFull, numberLocale, resetNumberLocale } from "../number-format";

afterEach(() => {
  sessionStorage.clear();
  vi.restoreAllMocks();
  resetNumberLocale();
});

describe("number-format", () => {
  it("uses lakh / crore for India, even when the browser says en-US", () => {
    sessionStorage.setItem("kyra-detected-country", "IN");
    vi.spyOn(navigator, "language", "get").mockReturnValue("en-US");
    expect(numberLocale()).toBe("en-IN");
    expect(formatCompact(98_765)).toBe("98,765");
    expect(formatCompact(1_24_800)).toBe("1.2L");
    expect(formatCompact(3_40_00_000)).toBe("3.4Cr");
    expect(formatFull(1_24_800)).toBe("1,24,800");
  });

  it("uses K / M / B elsewhere", () => {
    sessionStorage.setItem("kyra-detected-country", "US");
    vi.spyOn(navigator, "language", "get").mockReturnValue("en-US");
    expect(formatCompact(124_800)).toBe("124.8K");
    expect(formatCompact(34_000_000)).toBe("34M");
    expect(formatCompact(2_100_000_000)).toBe("2.1B");
    expect(formatFull(124_800)).toBe("124,800");
  });
});
