import type { ReactNode } from "react";
import { Link } from "react-router-dom";

import { KyraLogo } from "@/components/kyra/kyra-logo";
import { useThemedScreen } from "@/hooks/use-theme";
import { useSignOut } from "./kyra-sidebar";

/**
 * Pages outside the app shell (Figma N1: workspace picker, team invitation, Terms & Privacy):
 * a white bar with the Kyra logo and one link on the right, the page on the grey canvas below.
 */
export function KyraBareFrame({ children, action }: { children: ReactNode; action?: "signout" | "back" }) {
  useThemedScreen("on");
  const signOut = useSignOut();
  const LINK =
    "rounded-md text-sm font-medium text-[var(--ky-primary-text)] outline-none hover:underline focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]";

  return (
    <div className="flex min-h-dvh flex-col bg-[var(--ky-bg-canvas)] text-[var(--ky-text)]">
      <header className="flex h-16 shrink-0 items-center justify-between border-b border-[var(--ky-border)] bg-[var(--ky-bg-surface)] px-6 sm:px-12">
        <Link to="/" aria-label="Kyra home" className="rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]">
          <KyraLogo tone="light" />
        </Link>
        {action === "signout" && (
          <button type="button" onClick={signOut} className={LINK}>
            Sign out
          </button>
        )}
        {action === "back" && (
          <Link to="/" className={LINK}>
            Back to Kyra
          </Link>
        )}
      </header>
      <main className="flex min-h-0 flex-1 flex-col">{children}</main>
    </div>
  );
}
