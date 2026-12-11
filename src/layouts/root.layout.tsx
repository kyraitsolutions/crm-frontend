import { Suspense, useLayoutEffect } from "react";
import { Outlet } from "react-router-dom";

import { ThemeUtils } from "@/utils/theme.utils";

export const RootLayout = () => {
  // The page may start themed (index.html, by URL). Children's layout effects run first,
  // so by now any themed screen has claimed it; otherwise (e.g. /login redirecting a
  // signed-in user to the dashboard) it goes back to light.
  useLayoutEffect(() => ThemeUtils.settle(), []);

  return (
    <div className="w-full">
      {/* Route pages are lazy-loaded: wait here without a blank flash of the whole app. */}
      <Suspense fallback={null}>
        <Outlet />
      </Suspense>
    </div>
  );
};
