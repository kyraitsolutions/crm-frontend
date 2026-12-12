import { MotionConfig } from "framer-motion";
import type { ReactNode } from "react";

import { KyraThemeToggle } from "@/components/kyra";
import { useThemedScreen } from "@/hooks/use-theme";
import { BrandPanel, CompactBrandHeader } from "./brand-panel";
import { LegalFooter } from "./brand-panel-parts";
import { FormBackdrop } from "./form-backdrop";

// Shell for every auth screen.
// Desktop ≥1024: brand panel | form, 50/50.  Tablet: navy header + form.  Phone: navy bar + form.
// `aside` replaces the desktop panel content (logo and footer stay); default = benefit showcase.

type TAuthLayoutProps = { children: ReactNode; aside?: ReactNode };

export const AuthLayout = ({ children, aside }: TAuthLayoutProps) => {
  useThemedScreen(); // light / dark / system, shared with onboarding

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex min-h-svh w-full flex-col bg-ky-bg-surface font-ky-ui text-ky-text transition-colors duration-300 lg:flex-row">
        <BrandPanel>{aside}</BrandPanel>
        <CompactBrandHeader />
        <main className="relative flex flex-1 flex-col items-center justify-center bg-ky-bg-surface px-6 py-[30px] md:bg-ky-bg-canvas md:px-12 md:py-[52px] lg:w-1/2">
          <FormBackdrop />
          <KyraThemeToggle className="absolute right-4 top-4 z-10 md:right-6 md:top-6" />
          {/* No card: the form sits directly on the softly tinted canvas. */}
          <div className="relative w-full max-w-[420px]">{children}</div>
          <LegalFooter className="relative mt-10 text-ky-text-secondary lg:hidden" />
        </main>
      </div>
    </MotionConfig>
  );
};
