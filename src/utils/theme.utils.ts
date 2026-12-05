import {
  BRAND_THEMES,
  DEFAULT_BRAND_THEME,
  DEFAULT_THEME_MODE,
  THEME_STORAGE,
  type TBrandTheme,
  type TThemeMode,
} from "@/constants/theme.constant";
import { LocalStorageUtils } from "./local-storage.utils";

const isBrandTheme = (value: unknown): value is TBrandTheme =>
  BRAND_THEMES.some((brand) => brand.id === value);

const isThemeMode = (value: unknown): value is TThemeMode =>
  value === "light" || value === "dark" || value === "system";

export class ThemeUtils {
  static getBrand(): TBrandTheme {
    const saved = LocalStorageUtils.getItem<string>(THEME_STORAGE.brand);
    return isBrandTheme(saved) ? saved : DEFAULT_BRAND_THEME;
  }

  static getMode(): TThemeMode {
    const saved = LocalStorageUtils.getItem<string>(THEME_STORAGE.mode);
    return isThemeMode(saved) ? saved : DEFAULT_THEME_MODE;
  }

  static setBrand(brand: TBrandTheme): void {
    LocalStorageUtils.setItem(THEME_STORAGE.brand, brand);
    ThemeUtils.applyBrand(brand);
  }

  static setMode(mode: TThemeMode): void {
    LocalStorageUtils.setItem(THEME_STORAGE.mode, mode);
    ThemeUtils.applyMode(mode);
  }

  static applyBrand(brand: TBrandTheme): void {
    document.documentElement.setAttribute("data-brand", brand);
  }

  static applyMode(mode: TThemeMode): void {
    const prefersDark =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-color-scheme: dark)").matches;
    const isDark = mode === "dark" || (mode === "system" && prefersDark);
    document.documentElement.classList.toggle("dark", isDark);
  }

  /** Call once before the first render so there is no flash of the wrong theme. */
  static init(): void {
    try {
      ThemeUtils.applyBrand(ThemeUtils.getBrand());
      ThemeUtils.applyMode(ThemeUtils.getMode());
    } catch (error) {
      // Theme must never block the app from booting.
      console.error("Theme init failed", error);
    }
  }
}
