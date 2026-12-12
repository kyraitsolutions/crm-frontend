/**
 * Numbers in the viewer's country style, short when they're big:
 * India 1,24,800 → "1.2L", 3,40,00,000 → "3.4Cr"; elsewhere "124.8K", "34M", "2.1B".
 *
 * Country: a country already detected this session, else an Indian time zone, else the
 * browser language. Many Indian PCs report "en-US", so the time zone matters. No network,
 * no big lookup tables.
 */

const INDIAN_ZONES = new Set(["Asia/Kolkata", "Asia/Calcutta"]);

let cached: string | undefined;

export function numberLocale(): string {
  if (cached) return cached;
  let locale = "en-IN";
  try {
    const language = typeof navigator !== "undefined" ? navigator.language || "en-IN" : "en-IN";
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const detected = typeof sessionStorage !== "undefined" ? sessionStorage.getItem("kyra-detected-country") : null;
    const india = detected ? detected === "IN" : INDIAN_ZONES.has(zone);
    locale = india ? "en-IN" : language;
    new Intl.NumberFormat(locale); // throws on a bad tag
  } catch {
    locale = "en-IN";
  }
  cached = locale;
  return locale;
}

/** Test hook: forget the cached locale. */
export const resetNumberLocale = () => {
  cached = undefined;
};

const formatters = new Map<string, Intl.NumberFormat>();
const formatter = (key: string, options: Intl.NumberFormatOptions) => {
  const id = `${numberLocale()}|${key}`;
  let f = formatters.get(id);
  if (!f) {
    f = new Intl.NumberFormat(numberLocale(), options);
    formatters.set(id, f);
  }
  return f;
};

/** Full number with grouping: 1,24,800 (India) / 124,800. */
export const formatFull = (value: number) => formatter("full", { maximumFractionDigits: 0 }).format(value);

/** Below this, numbers are shown in full (1 lakh: "99,999" still fits a phone card). */
export const COMPACT_FROM = 100_000;

/** "98,765", then "1.2L" / "3.4Cr" (India) or "124.8K" / "2.1B". */
export function formatCompact(value: number) {
  if (Math.abs(value) < COMPACT_FROM) return formatFull(value);
  return formatter("compact", { notation: "compact", maximumFractionDigits: 1 }).format(value);
}
