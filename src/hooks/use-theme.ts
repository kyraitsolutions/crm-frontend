import { useCallback, useLayoutEffect, useSyncExternalStore } from "react";

import type { TThemeMode } from "@/constants/theme.constant";
import { ThemeUtils } from "@/utils/theme.utils";

/**
 * The saved interface mode (light / dark / system) and what it means right now.
 * Updates when it changes here, in another tab, or (System) when the OS switches.
 */
export const useThemeMode = () => {
  const mode = useSyncExternalStore(ThemeUtils.subscribe, ThemeUtils.effectiveMode, ThemeUtils.effectiveMode);
  const resolved = useSyncExternalStore(
    ThemeUtils.subscribe,
    () => ThemeUtils.resolve(ThemeUtils.effectiveMode()),
    () => "light" as const,
  );
  const setMode = useCallback((next: TThemeMode) => ThemeUtils.setMode(next), []);
  return { mode, resolved, setMode };
};

/**
 * Put this in a screen built on the Kyra tokens: while it is mounted the page follows the
 * interface mode. `inherit` (loaders between screens) keeps whatever the page shows now;
 * `dashboard` (the app shell) is light until the user has chosen a mode.
 */
export const useThemedScreen = (kind: "on" | "inherit" | "dashboard" = "on") => {
  // Layout effect: themed before the browser paints the screen.
  useLayoutEffect(() => {
    ThemeUtils.enter(kind);
    return () => ThemeUtils.leave(kind);
  }, [kind]);
};
