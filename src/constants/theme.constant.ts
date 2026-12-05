// Brand themes and modes from the Kyra Design System (Figma → Brand / Theme collections).
// The CSS for each brand lives in src/styles/kyra-tokens.css ([data-brand="..."]).

export const BRAND_THEMES = [
  { id: "pink", label: "Pink", swatch: "#D6336C" },
  { id: "green", label: "Green", swatch: "#15803D" },
  { id: "forest", label: "Forest", swatch: "#21733F" },
  { id: "red", label: "Red", swatch: "#DC2626" },
  { id: "orange", label: "Orange", swatch: "#C2410C" },
  { id: "blue", label: "Blue", swatch: "#2563EB" },
  { id: "indigo", label: "Indigo", swatch: "#4F46E5" },
  { id: "violet", label: "Violet", swatch: "#7C3AED" },
  { id: "teal", label: "Teal", swatch: "#0F766E" },
  { id: "amber", label: "Amber", swatch: "#F59E0B" },
] as const;

export type TBrandTheme = (typeof BRAND_THEMES)[number]["id"];
export type TThemeMode = "light" | "dark" | "system";

export const DEFAULT_BRAND_THEME: TBrandTheme = "pink";
export const DEFAULT_THEME_MODE: TThemeMode = "light";

// localStorage (not cookies): CookieUtils.clear() runs on Google sign-in and on 401,
// and the user's look should survive that.
export const THEME_STORAGE = {
  brand: "_kyra-theme-brand",
  mode: "_kyra-theme-mode",
  /** Light/dark for the sign-in screens only (does not affect the dashboard). */
  authMode: "_kyra-auth-mode",
};
