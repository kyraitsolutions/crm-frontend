import { useCallback, useEffect, useState } from "react";

import { THEME_STORAGE } from "@/constants/theme.constant";
import { LocalStorageUtils } from "@/utils/local-storage.utils";

// Light/dark for the sign-in screens only. Own storage key + `.dark` on the auth wrapper,
// so it can never change how the dashboard looks.

const readAuthDark = () => {
  try {
    return LocalStorageUtils.getItem<string>(THEME_STORAGE.authMode) === "dark";
  } catch {
    return false;
  }
};

export const useAuthTheme = () => {
  const [dark, setDark] = useState(readAuthDark);

  useEffect(() => {
    try {
      LocalStorageUtils.setItem(THEME_STORAGE.authMode, dark ? "dark" : "light");
    } catch {
      // Storage can be blocked (private mode); the toggle still works for this visit.
    }
  }, [dark]);

  const toggle = useCallback(() => setDark((d) => !d), []);
  return { dark, toggle };
};
