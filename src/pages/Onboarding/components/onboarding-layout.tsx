import { Check } from "lucide-react";
import type { ReactNode } from "react";

import { KyraLogo, KyraThemeToggle } from "@/components/kyra";
import { useThemedScreen } from "@/hooks/use-theme";
import { cn } from "@/lib/utils";

// Figma "N1 · Onboarding" 01–05: top bar, 288px step list (desktop), centred 688px form,
// sticky Back / Continue bar. Phone/tablet: the step list becomes a progress bar.

export const SETUP_STEPS = [
  "Personal information",
  "Company information",
  "Workspace goals",
  "Connect channels",
] as const;

type TProps = {
  /** 0-based index into SETUP_STEPS. */
  current: number;
  children: ReactNode;
  actions: ReactNode;
  /** Right side of the top bar (e.g. Log out). */
  headerAction?: ReactNode;
};

export const OnboardingLayout = ({
  current,
  children,
  actions,
  headerAction,
}: TProps) => {
  useThemedScreen(); // same light / dark / system as the sign-in screens
  return (
    <div className="flex min-h-dvh flex-col bg-ky-bg-canvas font-ky-body text-ky-text transition-colors duration-300">
      <header className="flex h-16 shrink-0 items-center justify-between gap-4 border-b border-ky-border bg-ky-bg-surface px-6 md:px-12">
        <KyraLogo tone="light" />
        <div className="flex items-center gap-2 md:gap-3">
          <KyraThemeToggle />
          {headerAction}
        </div>
      </header>

      <div className="flex flex-1">
        <OnboardingStepper current={current} />

        <div className="flex min-w-0 flex-1 flex-col">
          <MobileProgress current={current} />
          {/* Container queries: the form follows the space it actually has (the step list takes
            288px), not the viewport. 688px up to Figma's 1440 desktop; wider screens get more room. */}
          <main className="@container/main flex flex-1 justify-center px-6 pb-10 pt-6 md:px-11 lg:pt-10">
            <div className="@container w-full max-w-[688px] @[78rem]/main:max-w-[1040px] @[120rem]/main:max-w-[1280px]">
              {children}
            </div>
          </main>
          <footer className="sticky bottom-0 z-10 flex items-center justify-between gap-3 border-t border-ky-border bg-ky-bg-surface px-6 py-4 md:px-10">
            {actions}
          </footer>
        </div>
      </div>
    </div>
  );
};

const OnboardingStepper = ({ current }: { current: number }) => (
  <nav
    aria-label="Workspace setup"
    className="hidden w-72 shrink-0 flex-col gap-[22px] border-r border-ky-border bg-ky-bg-surface px-7 py-10 lg:flex"
  >
    <p className="text-[11px] font-medium uppercase leading-4 tracking-[0.06em] text-ky-primary-hover">
      Workspace setup
    </p>
    <p className="font-ky-heading text-xl font-semibold leading-7">
      Get started
    </p>
    <ol className="flex flex-col gap-[22px]">
      {SETUP_STEPS.map((label, index) => {
        const done = index < current;
        const active = index === current;
        return (
          <li
            key={label}
            aria-current={active ? "step" : undefined}
            className={cn(
              "flex items-center gap-2.5 rounded-ky-md text-sm font-medium leading-5",
              active &&
                "-mx-1.5 bg-ky-primary-subtle p-1.5 text-ky-primary-hover",
            )}
          >
            <span
              className={cn(
                "flex size-[30px] shrink-0 items-center justify-center rounded-ky-md",
                active
                  ? "bg-ky-bg-surface text-ky-primary-hover"
                  : done
                    ? "bg-ky-primary-subtle text-ky-primary-hover"
                    : "bg-ky-bg-surface-sunken text-ky-text-secondary",
              )}
            >
              {done ? (
                <Check className="size-4" strokeWidth={2.5} aria-hidden />
              ) : (
                index + 1
              )}
            </span>
            <span>
              {label}
              {done && <span className="sr-only"> (done)</span>}
            </span>
          </li>
        );
      })}
    </ol>
  </nav>
);

/** Phone/tablet: "Step 1 of 4" + four 5px bars (Figma 01 · Phone). */
const MobileProgress = ({ current }: { current: number }) => (
  <div className="flex flex-col gap-2 px-6 pt-6 lg:hidden">
    <p className="text-sm font-medium leading-5 text-ky-primary-hover">
      Step {current + 1} of {SETUP_STEPS.length}
    </p>
    <div className="flex gap-1.5" aria-hidden>
      {SETUP_STEPS.map((label, index) => (
        <span
          key={label}
          className={cn(
            "h-[5px] flex-1 rounded-[3px] transition-colors duration-300",
            index <= current ? "bg-ky-primary" : "bg-ky-border",
          )}
        />
      ))}
    </div>
  </div>
);

/**
 * Page heading: overline + title (24px phone, 32px desktop) + description.
 * Phones already show "Step N of 4" above, so the overline there is the section name (Figma 01 · Phone).
 */
export const StepHeading = ({
  overline,
  section,
  title,
  description,
}: {
  overline: string;
  section?: string;
  title: string;
  description: ReactNode;
}) => (
  <div className="flex flex-col gap-2">
    <p className="text-[11px] font-medium uppercase leading-4 tracking-[0.06em] text-ky-primary-hover">
      <span className={section ? "hidden lg:inline" : undefined}>
        {overline}
      </span>
      {section && <span className="lg:hidden">{section}</span>}
    </p>
    <h1
      tabIndex={-1}
      className="font-ky-heading text-2xl font-semibold leading-8 text-ky-text outline-none md:text-[32px] md:leading-10"
    >
      {title}
    </h1>
    <p className="text-sm leading-5 text-ky-text-secondary">{description}</p>
  </div>
);
