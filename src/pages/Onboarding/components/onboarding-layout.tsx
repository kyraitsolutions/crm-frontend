import { Building2, Check, Plug, Target, UserRound, type LucideIcon } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";

import { KyraLogo, KyraThemeToggle } from "@/components/kyra";
import { useThemedScreen } from "@/hooks/use-theme";
import { cn } from "@/lib/utils";

// Figma "N1 · Onboarding" 01–05, reworked: step list on the left (with Log out at its foot),
// the form right next to it, and a live preview of the whole setup on wide screens.
// Phone/tablet: the step list becomes a progress bar and Log out stays in the top bar.

export const SETUP_STEPS = ["Personal information", "Company information", "Workspace goals", "Connect channels"] as const;

export const STEP_ICONS: LucideIcon[] = [UserRound, Building2, Target, Plug];

type TProps = {
  /** 0-based index into SETUP_STEPS. */
  current: number;
  children: ReactNode;
  actions: ReactNode;
  /** Log out: at the foot of the step list on desktop, in the top bar below lg. */
  logout?: ReactNode;
  /** Who is signed in, shown above Log out. */
  account?: { name: string; email?: string };
  /** Live preview of the form, beside it on wide screens. */
  preview?: ReactNode;
};

export const OnboardingLayout = ({ current, children, actions, logout, account, preview }: TProps) => {
  useThemedScreen(); // same light / dark / system as the sign-in screens
  // The page never scrolls as a whole: header, step list and footer stay put and only the
  // form column scrolls. A new step starts at the top of that column.
  const scroller = useRef<HTMLDivElement>(null);
  useEffect(() => {
    scroller.current?.scrollTo?.({ top: 0 });
  }, [current]);
  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-ky-bg-canvas font-ky-body text-ky-text transition-colors duration-300">
      <header className="flex h-16 shrink-0 items-center justify-between gap-4 border-b border-ky-border bg-ky-bg-surface px-6 md:px-8">
        <KyraLogo tone="light" />
        <div className="flex items-center gap-2 md:gap-3">
          <KyraThemeToggle />
          {logout && <div className="lg:hidden">{logout}</div>}
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        <OnboardingStepper current={current} logout={logout} account={account} />

        <div className="relative flex min-h-0 min-w-0 flex-1 flex-col">
          <OnboardingBackdrop />
          <div ref={scroller} data-onboarding-scroll className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain">
            <MobileProgress current={current} />
            <div className="relative flex gap-8 px-6 pb-10 pt-6 md:px-10 lg:pt-10 xl:gap-10">
              {/* The form sits next to the step list; container queries size its field grid. */}
              <main className="@container min-w-0 flex-1 xl:max-w-[720px]">{children}</main>
              {preview && (
                <aside aria-label="Preview" className="hidden w-[360px] shrink-0 xl:block 2xl:w-[400px]">
                  {/* Sticky only when the window is tall enough to hold all of it; otherwise it scrolls with the form. */}
                  <div className="[@media(min-height:860px)]:sticky [@media(min-height:860px)]:top-6">{preview}</div>
                </aside>
              )}
            </div>
          </div>
          <footer className="relative z-10 flex shrink-0 items-center justify-between gap-3 border-t border-ky-border bg-ky-bg-surface/95 px-6 py-4 backdrop-blur md:px-10">
            {actions}
          </footer>
        </div>
      </div>
    </div>
  );
};

const OnboardingStepper = ({ current, logout, account }: { current: number; logout?: ReactNode; account?: TProps["account"] }) => (
  <nav
    aria-label="Workspace setup"
    className="hidden w-72 shrink-0 flex-col overflow-y-auto border-r border-ky-border bg-ky-bg-surface px-6 py-8 lg:flex"
  >
    <p className="text-[11px] font-medium uppercase leading-4 tracking-[0.06em] text-ky-primary-hover">Workspace setup</p>
    <p className="mt-2 font-ky-heading text-xl font-semibold leading-7">Get started</p>
    <p className="mt-1 text-xs leading-4 text-ky-text-secondary">About 3 minutes. Your answers are saved as you go.</p>

    <ol className="relative mt-7 flex flex-col gap-2">
      {SETUP_STEPS.map((label, index) => {
        const done = index < current;
        const active = index === current;
        const Icon = STEP_ICONS[index];
        return (
          <li
            key={label}
            aria-current={active ? "step" : undefined}
            className={cn(
              "relative flex items-center gap-3 rounded-ky-md p-1.5 text-sm font-medium leading-5 text-ky-text-secondary",
              active && "bg-ky-primary-subtle text-ky-primary-hover",
              done && "text-ky-text",
            )}
          >
            {/* Guide line between the step icons. */}
            {index < SETUP_STEPS.length - 1 && (
              <span aria-hidden className={cn("absolute left-[22px] top-[42px] h-3 w-px", done ? "bg-ky-primary" : "bg-ky-border")} />
            )}
            <span
              className={cn(
                "flex size-8 shrink-0 items-center justify-center rounded-ky-md border",
                active
                  ? "border-transparent bg-ky-bg-surface text-ky-primary-hover shadow-sm"
                  : done
                    ? "border-transparent bg-ky-primary text-white"
                    : "border-ky-border bg-ky-bg-surface-sunken text-ky-text-secondary",
              )}
            >
              {done ? <Check className="size-4" strokeWidth={2.5} aria-hidden /> : <Icon className="size-4" aria-hidden />}
            </span>
            <span className="flex flex-col">
              <span className="text-[11px] font-normal leading-4 opacity-80">Step {index + 1}</span>
              <span>
                {label}
                {done && <span className="sr-only"> (done)</span>}
              </span>
            </span>
          </li>
        );
      })}
    </ol>

    {logout && (
      <div className="mt-auto flex flex-col gap-3 border-t border-ky-border pt-4">
        {account && (
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-ky-primary-subtle text-xs font-semibold text-ky-primary-hover">
              {initials(account.name || account.email)}
            </span>
            <span className="min-w-0">
              <span className="block truncate text-sm font-medium leading-5">{account.name || "Signed in"}</span>
              {account.email && <span className="block truncate text-xs leading-4 text-ky-text-secondary">{account.email}</span>}
            </span>
          </div>
        )}
        {logout}
      </div>
    )}
  </nav>
);

const initials = (text?: string) =>
  (text || "?")
    .trim()
    .split(/[\s@.]+/)
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase())
    .join("");

/** Soft brand glow, a dot grid and contour lines behind the form. Decorative only. */
const OnboardingBackdrop = () => (
  <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
    <div className="absolute -right-40 -top-40 size-[520px] rounded-full bg-[radial-gradient(circle,color-mix(in_srgb,var(--ky-brand-500)_16%,transparent),transparent_68%)]" />
    <div className="absolute -bottom-48 left-1/4 size-[460px] rounded-full bg-[radial-gradient(circle,color-mix(in_srgb,var(--ky-brand-300)_12%,transparent),transparent_70%)]" />
    <svg className="absolute inset-0 size-full text-ky-border [mask-image:linear-gradient(to_bottom,black,transparent_70%)]" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <pattern id="ky-onboarding-dots" width="22" height="22" patternUnits="userSpaceOnUse">
          <circle cx="1.5" cy="1.5" r="1.1" fill="currentColor" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#ky-onboarding-dots)" opacity="0.55" />
    </svg>
    <svg className="absolute -right-24 top-24 w-[560px] text-ky-primary opacity-[0.10]" viewBox="0 0 560 420" fill="none" xmlns="http://www.w3.org/2000/svg">
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <path
          key={i}
          d={`M${20 + i * 14} ${330 - i * 26} C ${140 + i * 10} ${200 - i * 30}, ${260 - i * 8} ${420 - i * 22}, ${400 - i * 6} ${240 - i * 28} S ${520 - i * 4} ${90 - i * 12}, ${560} ${70 - i * 10}`}
          stroke="currentColor"
          strokeWidth="1.5"
        />
      ))}
    </svg>
  </div>
);

/** Phone/tablet: "Step 1 of 4" + four 5px bars (Figma 01 · Phone). */
const MobileProgress = ({ current }: { current: number }) => (
  <div className="relative flex flex-col gap-2 px-6 pt-6 lg:hidden">
    <p className="text-sm font-medium leading-5 text-ky-primary-hover">
      Step {current + 1} of {SETUP_STEPS.length}
    </p>
    <div className="flex gap-1.5" aria-hidden>
      {SETUP_STEPS.map((label, index) => (
        <span key={label} className={cn("h-[5px] flex-1 rounded-[3px] transition-colors duration-300", index <= current ? "bg-ky-primary" : "bg-ky-border")} />
      ))}
    </div>
  </div>
);

/**
 * Page heading: icon + overline + title (24px phone, 32px desktop) + description.
 * Phones already show "Step N of 4" above, so the overline there is the section name (Figma 01 · Phone).
 */
export const StepHeading = ({
  overline,
  section,
  title,
  description,
  icon: Icon,
}: {
  overline: string;
  section?: string;
  title: string;
  description: ReactNode;
  icon?: LucideIcon;
}) => (
  <div className="flex items-start gap-4">
    {Icon && (
      <span aria-hidden className="mt-1 hidden size-12 shrink-0 items-center justify-center rounded-ky-md bg-ky-primary-subtle text-ky-primary-hover md:flex">
        <Icon className="size-6" />
      </span>
    )}
    <div className="flex flex-col gap-2">
      <p className="text-[11px] font-medium uppercase leading-4 tracking-[0.06em] text-ky-primary-hover">
        <span className={section ? "hidden lg:inline" : undefined}>{overline}</span>
        {section && <span className="lg:hidden">{section}</span>}
      </p>
      <h1 tabIndex={-1} className="font-ky-heading text-xl font-semibold leading-7 text-ky-text outline-none md:text-2xl md:leading-8">
        {title}
      </h1>
      <p className="text-sm leading-5 text-ky-text-secondary">{description}</p>
    </div>
  </div>
);
