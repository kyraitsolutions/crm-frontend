// Best guess of the visitor's country, without any network call (no IP lookup):
// 1. time zone (where the device is) → country, via country-state-city (loaded on demand)
// 2. region in the browser language ("en-IN") — weak: many people keep "en-US"
// 3. fallback
// The result is a suggestion only; forms always let people change it.

const STORAGE_KEY = "kyra-detected-country";

// Old names browsers still report; country-state-city lists the new ones.
const ZONE_ALIASES: Record<string, string> = {
  "Asia/Calcutta": "Asia/Kolkata",
  "Asia/Saigon": "Asia/Ho_Chi_Minh",
  "Asia/Katmandu": "Asia/Kathmandu",
  "Asia/Rangoon": "Asia/Yangon",
  "Europe/Kiev": "Europe/Kyiv",
  "America/Buenos_Aires": "America/Argentina/Buenos_Aires",
};

const fromLanguage = (): string | undefined => {
  const tags = typeof navigator === "undefined" ? [] : navigator.languages?.length ? navigator.languages : [navigator.language];
  for (const tag of tags) {
    try {
      const region = new Intl.Locale(tag).region; // only an explicit region; "en" alone says nothing
      if (region && /^[A-Z]{2}$/.test(region)) return region;
    } catch {
      // invalid tag
    }
  }
  return undefined;
};

const fromTimeZone = async (): Promise<string | undefined> => {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  if (!zone || zone === "UTC" || zone.startsWith("Etc/")) return undefined;
  const name = ZONE_ALIASES[zone] ?? zone;
  const { Country } = await import("country-state-city");
  return Country.getAllCountries().find((c) => c.timezones?.some((t) => t.zoneName === name || t.zoneName === zone))?.isoCode;
};

let pending: Promise<string> | undefined;

/** ISO 3166 alpha-2 code ("IN"). Cached for the tab. */
export const detectCountry = (fallback = "IN"): Promise<string> => {
  const saved = typeof sessionStorage !== "undefined" ? sessionStorage.getItem(STORAGE_KEY) : null;
  if (saved) return Promise.resolve(saved);
  pending ??= fromTimeZone()
    .catch(() => undefined)
    .then((code) => code ?? fromLanguage() ?? fallback)
    .then((code) => {
      try {
        sessionStorage.setItem(STORAGE_KEY, code);
      } catch {
        // private mode
      }
      return code;
    });
  return pending;
};
