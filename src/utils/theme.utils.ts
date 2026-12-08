import {
  BRAND_THEMES,
  DEFAULT_BRAND_THEME,
  DEFAULT_THEME_MODE,
  THEME_STORAGE,
  type TBrandTheme,
  type TThemeMode,
} from "@/constants/theme.constant";
import { LocalStorageUtils } from "./local-storage.utils";

// Interface mode (Figma "Settings · Appearance": Light / Dark / System) and brand colour.
//
// One saved preference for the whole app. It is *applied* (`.dark` on <html>) only on
// screens built on the Kyra tokens (sign-in, onboarding, …), which opt in with
// `useThemedScreen()`. The dashboard still uses fixed light colours (bg-white, text-gray-…),
// so it stays light until each module moves to the tokens: dark there would be unreadable.

const isBrandTheme = (value: unknown): value is TBrandTheme => BRAND_THEMES.some((brand) => brand.id === value);

const isThemeMode = (value: unknown): value is TThemeMode => value === "light" || value === "dark" || value === "system";

/** Paths whose first paint is a themed screen: themed before React starts (no flash). */
const THEMED_PATHS = ["/login", "/register", "/forgot-password", "/reset-password", "/auth/callback", "/on-boarding"];
/** The signed-in app: dark only once the user has chosen a mode (see `effectiveMode`). */
const DASHBOARD_PATHS = ["/dashboard", "/teams"];

const darkQuery = () => (typeof window !== "undefined" ? window.matchMedia?.("(prefers-color-scheme: dark)") : undefined);

type TListener = () => void;
type TScreenKind = "on" | "inherit" | "dashboard";
const listeners = new Set<TListener>();

// Which screens are mounted: "on" screens make the page themed; "inherit" ones (the loader
// between screens) keep it as it is, so sign-in → loader → onboarding never flashes light.
let onCount = 0;
let inheritCount = 0;
/** The app shell is mounted (or, before React, the URL is a dashboard one). */
let dashCount = 0;
let bootDashboard = false;
let themed = false;
let watching = false;
/** Only used when storage is blocked. */
let sessionMode: TThemeMode | undefined;

export class ThemeUtils {
  static getBrand(): TBrandTheme {
    const saved = LocalStorageUtils.getItem<string>(THEME_STORAGE.brand);
    return isBrandTheme(saved) ? saved : DEFAULT_BRAND_THEME;
  }

  static getMode(): TThemeMode {
    if (sessionMode) return sessionMode;
    try {
      const saved = localStorage.getItem(THEME_STORAGE.mode);
      if (saved !== null) {
        const value = JSON.parse(saved) as unknown;
        if (isThemeMode(value)) return value;
      }
      // Before one setting existed, the sign-in screens saved their own light/dark.
      const legacy = localStorage.getItem(THEME_STORAGE.authMode);
      if (legacy !== null) {
        const value = JSON.parse(legacy) as unknown;
        if (value === "dark" || value === "light") return value;
      }
    } catch {
      // Blocked or corrupt storage: fall through to the default.
    }
    return DEFAULT_THEME_MODE;
  }

  /** Has the user picked a mode (here, on sign-in, or in Settings)? */
  static hasSavedMode(): boolean {
    if (sessionMode) return true;
    try {
      return localStorage.getItem(THEME_STORAGE.mode) !== null || localStorage.getItem(THEME_STORAGE.authMode) !== null;
    } catch {
      return false;
    }
  }

  /**
   * The mode that applies on the current screen. The dashboard stays light for anyone who
   * has never chosen, so existing users on a dark OS see no change until they pick Dark
   * (or System) themselves.
   */
  static effectiveMode(): TThemeMode {
    if ((dashCount > 0 || bootDashboard) && onCount === 0 && !ThemeUtils.hasSavedMode()) return "light";
    return ThemeUtils.getMode();
  }

  /** "system" → what the OS uses right now. */
  static resolve(mode: TThemeMode = ThemeUtils.getMode()): "light" | "dark" {
    if (mode === "system") return darkQuery()?.matches ? "dark" : "light";
    return mode;
  }

  static setBrand(brand: TBrandTheme): void {
    LocalStorageUtils.setItem(THEME_STORAGE.brand, brand);
    ThemeUtils.applyBrand(brand);
  }

  static setMode(mode: TThemeMode): void {
    try {
      localStorage.setItem(THEME_STORAGE.mode, JSON.stringify(mode));
      localStorage.removeItem(THEME_STORAGE.authMode);
    } catch {
      // Storage blocked (private mode): still switch for this visit.
      sessionMode = mode;
    }
    ThemeUtils.sync();
  }

  static applyBrand(brand: TBrandTheme): void {
    document.documentElement.setAttribute("data-brand", brand);
  }

  /** Is the page themed now (a Kyra-token screen is showing)? */
  static isThemed(): boolean {
    return themed;
  }

  /** Light or dark as currently shown on the page. */
  static shown(): "light" | "dark" {
    return themed ? ThemeUtils.resolve(ThemeUtils.effectiveMode()) : "light";
  }

  static subscribe(listener: TListener): () => void {
    listeners.add(listener);
    ThemeUtils.watch();
    return () => listeners.delete(listener);
  }

  /**
   * A screen built on the Kyra tokens mounts (`inherit`: keep the current look only;
   * `dashboard`: the app shell, themed with the light default described in `effectiveMode`).
   */
  static enter(kind: TScreenKind = "on"): void {
    if (kind === "on") onCount += 1;
    else if (kind === "dashboard") dashCount += 1;
    else inheritCount += 1;
    ThemeUtils.evaluate();
  }

  static leave(kind: TScreenKind = "on"): void {
    if (kind === "on") onCount = Math.max(0, onCount - 1);
    else if (kind === "dashboard") dashCount = Math.max(0, dashCount - 1);
    else inheritCount = Math.max(0, inheritCount - 1);
    // The next screen mounts in the same React commit: decide after it, so a themed →
    // themed move never shows one light frame.
    queueMicrotask(ThemeUtils.evaluate);
  }

  /** After the first render: drop the start-up theme if no Kyra screen took it. */
  static settle(): void {
    queueMicrotask(ThemeUtils.evaluate);
  }

  /** Call once before the first render so there is no flash of the wrong theme. */
  static init(): void {
    try {
      ThemeUtils.applyBrand(ThemeUtils.getBrand());
      // Same paths as the inline script in index.html (which already painted it).
      const path = window.location.pathname;
      bootDashboard = DASHBOARD_PATHS.some((prefix) => path.startsWith(prefix));
      themed = bootDashboard || THEMED_PATHS.some((prefix) => path.startsWith(prefix));
      ThemeUtils.paint();
      ThemeUtils.watch();
    } catch (error) {
      // Theme must never block the app from booting.
      console.error("Theme init failed", error);
    }
  }

  private static evaluate(): void {
    const next = onCount > 0 || dashCount > 0 || (inheritCount > 0 && themed);
    // The boot guess holds through the loader until a real screen (or nothing) takes over.
    const wasBoot = bootDashboard;
    if (onCount > 0 || dashCount > 0 || !next) bootDashboard = false;
    if (next === themed && wasBoot === bootDashboard) return;
    themed = next;
    ThemeUtils.sync();
  }

  private static sync(): void {
    ThemeUtils.paint();
    listeners.forEach((listener) => listener());
  }

  private static paint(): void {
    const dark = ThemeUtils.shown() === "dark";
    const root = document.documentElement;
    root.classList.toggle("dark", dark);
    // Native controls, scrollbars and autofill follow too.
    root.style.colorScheme = themed ? (dark ? "dark" : "light") : "";
  }

  /** OS changes (System mode) and other tabs changing the preference. */
  private static watch(): void {
    if (watching || typeof window === "undefined") return;
    watching = true;
    darkQuery()?.addEventListener?.("change", () => {
      if (ThemeUtils.getMode() === "system") ThemeUtils.sync();
    });
    window.addEventListener("storage", (event) => {
      if (event.key === THEME_STORAGE.mode || event.key === null) ThemeUtils.sync();
    });
  }
}
