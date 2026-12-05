import { AnimatePresence, MotionConfig, motion, useReducedMotion, type Variants } from "framer-motion";
import { Megaphone, MessageCircleMore, Moon, Sun, UserRoundPlus, type LucideIcon } from "lucide-react";
import { memo, useCallback, useEffect, useState, type ReactNode } from "react";

import { THEME_STORAGE } from "@/constants/theme.constant";
import { fadeUp, staggerContainer } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { LocalStorageUtils } from "@/utils/local-storage.utils";

// Figma: "N1 · Authentication · Light" → Authentication layout (7:5 desktop, 7:9 tablet, 7:13 phone)
// Desktop ≥1024: brand panel (navy + brand glow) | form, 50/50.
// Tablet 768–1023: navy header with logo, promise and benefits in a row; form below.
// Phone <768: navy bar with the logo only; form below.
//
// Performance: glows are static CSS gradients (no blur filters), the form backdrop is one
// static SVG, and the benefit rotation is driven by one CSS stroke animation (the outline).

type TBenefitId = "inbox" | "leads" | "campaigns";

const BENEFITS: { id: TBenefitId; label: string; Icon: LucideIcon }[] = [
  { id: "inbox", label: "WhatsApp inbox", Icon: MessageCircleMore },
  { id: "leads", label: "Lead tracking", Icon: UserRoundPlus },
  { id: "campaigns", label: "Campaigns", Icon: Megaphone },
];

/** How long each benefit stays selected before the panel moves to the next one. */
const ROTATE_MS = 6500;

const BRAND_PANEL_BG = {
  backgroundColor: "#0F172A",
  backgroundImage: [
    "radial-gradient(120% 70% at 0% 100%, color-mix(in srgb, var(--ky-brand-500) 22%, transparent) 0%, transparent 60%)",
    "radial-gradient(80% 50% at 100% 0%, color-mix(in srgb, var(--ky-brand-400) 10%, transparent) 0%, transparent 70%)",
  ].join(","),
};

export const KyraLogo = ({ tone = "dark" }: { tone?: "dark" | "light" }) => (
  <div className="flex items-center gap-2.5">
    <span className="flex size-9 items-center justify-center rounded-[10px] bg-ky-primary font-ky-heading text-xl font-semibold leading-7 text-ky-primary-foreground">
      K
    </span>
    <span
      className={cn(
        "font-ky-heading text-xl font-semibold leading-7",
        tone === "dark" ? "text-white" : "text-ky-text",
      )}
    >
      Kyra
    </span>
  </div>
);

const Overline = ({ children, className }: { children: ReactNode; className?: string }) => (
  <p className={cn("text-[11px] font-medium uppercase leading-4 tracking-[0.06em]", className)}>{children}</p>
);

const BenefitIcon = ({ Icon, active }: { Icon: LucideIcon; active?: boolean }) => (
  <span
    aria-hidden
    className={cn(
      "flex size-7 shrink-0 items-center justify-center rounded-[8px] transition-[background-color,color,box-shadow] duration-500",
      active
        ? "bg-ky-primary text-white shadow-[0_4px_14px_-4px_var(--ky-brand-500)]"
        : "bg-white/[0.06] text-[var(--ky-brand-400)] ring-1 ring-inset ring-white/10",
    )}
  >
    <Icon className="size-4" strokeWidth={2} />
  </span>
);

const LegalFooter = ({ className }: { className?: string }) => (
  <p className={cn("text-xs leading-4", className)}>© {new Date().getFullYear()} Kyra AI CRM · Privacy · Terms</p>
);

// ─── Product previews (desktop brand panel) ─────────────────────────────────
// "inbox" is the Figma preview (7:254). "leads" and "campaigns" reuse the same
// card anatomy so the panel can follow the benefit that is selected.

const panelVariants: Variants = {
  hidden: { opacity: 0, y: 8 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.5, ease: [0.22, 1, 0.36, 1], staggerChildren: 0.12, delayChildren: 0.05 } },
  exit: { opacity: 0, y: -6, transition: { duration: 0.28, ease: [0.4, 0, 1, 1] } },
};

const itemVariants: Variants = {
  hidden: { opacity: 0, y: 6 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.5, ease: [0.22, 1, 0.36, 1] } },
};

const Item = ({ children, className }: { children?: ReactNode; className?: string }) => (
  <motion.div variants={itemVariants} className={className}>
    {children}
  </motion.div>
);

const PreviewBubble = ({ children, out = false }: { children: ReactNode; out?: boolean }) => (
  <Item className={cn("w-fit max-w-[85%] rounded-[7px] px-2.5 py-1.5 text-xs leading-4 text-[#111827]", out ? "self-end bg-[#D9FDD3]" : "bg-[#F3F4F6]")}>
    {children}
  </Item>
);

const StagePill = ({ children, tone }: { children: ReactNode; tone: "success" | "info" | "warning" }) => (
  <span
    className={cn(
      "rounded-full px-2 py-0.5 text-[11px] font-medium leading-4",
      tone === "success" && "bg-[#DCFCE7] text-[#15803D]",
      tone === "info" && "bg-[#DBEAFE] text-[#1D4ED8]",
      tone === "warning" && "bg-[#FEF3C7] text-[#B45309]",
    )}
  >
    {children}
  </span>
);

const PreviewHeader = ({ title, meta }: { title: string; meta: string }) => (
  <Item className="flex items-center justify-between">
    <p className="text-sm font-medium leading-5 text-[#111827]">{title}</p>
    <p className="text-xs leading-4 text-[#15803D]">{meta}</p>
  </Item>
);

const Divider = () => <Item className="h-px bg-[#E5E7EB]" />;

const PREVIEWS: Record<TBenefitId, { title: string; body: ReactNode }> = {
  inbox: {
    title: "Kyra inbox",
    body: (
      <>
        <PreviewHeader title="Aarohi Retail" meta="WhatsApp" />
        <Divider />
        <PreviewBubble>Hi! Is the linen set still available?</PreviewBubble>
        <PreviewBubble out>Yes, it’s in stock! I can share the link.</PreviewBubble>
      </>
    ),
  },
  leads: {
    title: "Kyra leads",
    body: (
      <>
        <PreviewHeader title="New leads today" meta="+18 vs yesterday" />
        <Divider />
        {[
          { name: "Rahul Verma", source: "Google Ads", stage: "Qualified", tone: "success" as const },
          { name: "Meera Iyer", source: "Website", stage: "Contacted", tone: "info" as const },
          { name: "Arjun Patel", source: "WhatsApp", stage: "New", tone: "warning" as const },
        ].map((lead) => (
          <Item key={lead.name} className="flex items-center justify-between">
            <p className="text-xs leading-4 text-[#111827]">
              {lead.name} <span className="text-[#6B7280]">· {lead.source}</span>
            </p>
            <StagePill tone={lead.tone}>{lead.stage}</StagePill>
          </Item>
        ))}
      </>
    ),
  },
  campaigns: {
    title: "Kyra campaigns",
    body: (
      <>
        <PreviewHeader title="Diwali offer" meta="WhatsApp" />
        <Divider />
        <Item className="grid grid-cols-3 gap-2">
          {[
            { label: "Delivered", value: "2,280" },
            { label: "Read", value: "1,912" },
            { label: "Replied", value: "341" },
          ].map((stat) => (
            <div key={stat.label}>
              <p className="text-[11px] leading-4 text-[#6B7280]">{stat.label}</p>
              <p className="text-sm font-medium leading-5 tabular-nums text-[#111827]">{stat.value}</p>
            </div>
          ))}
        </Item>
        <Item className="h-1.5 overflow-hidden rounded-full bg-[#F3F4F6]">
          <motion.div
            className="h-full origin-left rounded-full bg-ky-primary"
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 0.84 }}
            transition={{ duration: 1.4, delay: 0.35, ease: [0.22, 1, 0.36, 1] }}
          />
        </Item>
      </>
    ),
  },
};

/** Default left-panel content: benefit tabs that drive a product preview. */
const BenefitShowcase = memo(() => {
  const reduceMotion = useReducedMotion();
  const [active, setActive] = useState<TBenefitId>("inbox");
  const [paused, setPaused] = useState(false);
  const preview = PREVIEWS[active];

  const next = useCallback(() => {
    setActive((current) => {
      const index = BENEFITS.findIndex((b) => b.id === current);
      return BENEFITS[(index + 1) % BENEFITS.length].id;
    });
  }, []);

  // Auto-rotation: the progress bar's CSS animation is the timer (onAnimationEnd → next),
  // so pausing on hover/focus freezes bar and timer together. Off for reduced motion.
  const autoRotate = !reduceMotion;

  return (
    <div
      className="flex flex-col gap-[30px]"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
    >
        <motion.div variants={fadeUp} className="flex flex-col gap-[7px]">
          <Overline className="text-slate-400">Built for customer teams</Overline>
          <h1 className="font-ky-heading text-[32px] font-semibold leading-10 text-white">
            Every conversation, lead and campaign in one place
          </h1>
        </motion.div>

        {/* Side-by-side segmented tabs. The active pill slides between tabs (layoutId) and a
            pink outline traces around it: that outline IS the timer (onAnimationEnd → next). */}
        <motion.div
          variants={fadeUp}
          role="tablist"
          aria-label="Product preview"
          className="grid grid-cols-3 gap-1 rounded-[14px] bg-white/[0.04] p-1 ring-1 ring-inset ring-white/[0.08]"
        >
          {BENEFITS.map(({ id, label, Icon }) => {
            const selected = active === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setActive(id)}
                className={cn(
                  "relative flex min-w-0 items-center justify-center gap-2 rounded-[10px] px-2 py-2 text-[13px] font-medium leading-5 transition-colors duration-500",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ky-brand-400)]",
                  selected ? "text-white" : "text-slate-400 hover:text-slate-200",
                )}
              >
                {selected && (
                  <motion.span
                    layoutId="ky-benefit-pill"
                    aria-hidden
                    className="absolute inset-0 rounded-[10px] bg-white/[0.09] shadow-[0_6px_20px_-8px_rgba(0,0,0,0.6)]"
                    transition={{ type: "spring", stiffness: 160, damping: 26, mass: 1 }}
                  />
                )}
                {selected && autoRotate && (
                  <svg aria-hidden className="pointer-events-none absolute inset-0 size-full overflow-visible">
                    <rect
                      key={id}
                      width="100%"
                      height="100%"
                      rx="10"
                      pathLength={1}
                      fill="none"
                      stroke="var(--ky-brand-400)"
                      strokeWidth="1.5"
                      strokeDasharray="1"
                      onAnimationEnd={next}
                      style={{
                        animation: `ky-benefit-outline ${ROTATE_MS}ms linear forwards`,
                        animationPlayState: paused ? "paused" : "running",
                      }}
                    />
                  </svg>
                )}
                <span className="relative flex min-w-0 items-center gap-2">
                  <BenefitIcon Icon={Icon} active={selected} />
                  <span className="truncate">{label}</span>
                </span>
              </button>
            );
          })}
        </motion.div>

        <motion.div
          variants={fadeUp}
          className="flex flex-col gap-3 rounded-[14px] bg-[#1E293B]/90 p-4 ring-1 ring-inset ring-white/[0.06]"
        >
          <div className="flex items-center justify-between">
            <Overline className="text-white">{preview.title}</Overline>
            <Overline className="text-slate-400">Product preview</Overline>
          </div>
          {/* Fixed height so the panel doesn't jump while previews swap. */}
          <div className="h-[150px]">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={active}
                role="tabpanel"
                variants={panelVariants}
                initial="hidden"
                animate="visible"
                exit="exit"
                className="flex h-full flex-col gap-2.5 rounded-[10px] bg-white p-3 font-ky-ui"
              >
                {preview.body}
              </motion.div>
            </AnimatePresence>
          </div>
        </motion.div>

        <motion.div variants={fadeUp} className="flex flex-col gap-2">
          <p className="text-sm leading-5 text-white">“Our team can pick up a conversation without losing the thread.”</p>
          <Overline className="text-slate-400">Sample customer quote</Overline>
        </motion.div>
    </div>
  );
});
BenefitShowcase.displayName = "BenefitShowcase";

/** Desktop left panel: logo + page-specific content (defaults to the benefit showcase) + footer. */
const BrandPanel = ({ children }: { children?: ReactNode }) => (
  <aside className="relative hidden w-1/2 flex-col overflow-hidden px-[78px] py-14 lg:flex" style={BRAND_PANEL_BG}>
    <motion.div
      className="my-auto flex flex-col gap-[30px]"
      variants={staggerContainer(0.1)}
      initial="hidden"
      animate="visible"
    >
      <motion.div variants={fadeUp}>
        <KyraLogo />
      </motion.div>
      {children ?? <BenefitShowcase />}
    </motion.div>
    <LegalFooter className="pt-8 text-slate-400" />
  </aside>
);


/** Tablet (md) header and phone bar. Hidden on desktop. */
const CompactBrandHeader = memo(() => (
  <header className="px-6 py-5 md:flex md:flex-col md:gap-3 md:px-10 md:py-6 lg:hidden" style={BRAND_PANEL_BG}>
    <KyraLogo />
    <div className="hidden flex-col gap-[7px] md:flex">
      <Overline className="text-slate-400">Built for customer teams</Overline>
      <p className="font-ky-heading text-2xl font-semibold leading-8 text-white">
        Every conversation, lead and campaign in one place
      </p>
    </div>
    <ul className="hidden items-center gap-6 md:flex">
      {BENEFITS.map(({ id, label, Icon }) => (
        <li key={id} className="flex items-center gap-2 text-sm font-medium leading-5 text-white">
          <BenefitIcon Icon={Icon} />
          {label}
        </li>
      ))}
    </ul>
  </header>
));
CompactBrandHeader.displayName = "CompactBrandHeader";

/** Quiet backdrop behind the form: dot grid + two rings, faded toward the edges. One static SVG. */
const FormBackdrop = memo(() => (
  <div
    aria-hidden
    className="pointer-events-none absolute inset-0 overflow-hidden"
    style={{
      backgroundImage:
        "radial-gradient(60% 45% at 100% 0%, color-mix(in srgb, var(--ky-brand-500) 12%, transparent) 0%, transparent 70%)," +
        "radial-gradient(55% 45% at 0% 100%, color-mix(in srgb, var(--ky-brand-400) 9%, transparent) 0%, transparent 70%)," +
        "radial-gradient(40% 30% at 15% 10%, color-mix(in srgb, #6366F1 6%, transparent) 0%, transparent 70%)",
    }}
  >
    <svg
      className="absolute inset-0 size-full text-ky-text opacity-[0.07]"
      style={{ maskImage: "radial-gradient(ellipse 70% 60% at 50% 45%, transparent 35%, #000 85%)" }}
    >
      <defs>
        <pattern id="ky-auth-dots" width="22" height="22" patternUnits="userSpaceOnUse">
          <circle cx="1.5" cy="1.5" r="1.2" fill="currentColor" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#ky-auth-dots)" />
    </svg>
    <svg
      className="absolute -right-24 -top-24 size-[360px] text-ky-primary opacity-[0.14]"
      viewBox="0 0 360 360"
      fill="none"
    >
      <circle cx="180" cy="180" r="120" stroke="currentColor" strokeWidth="1" />
      <circle cx="180" cy="180" r="170" stroke="currentColor" strokeWidth="1" strokeDasharray="3 7" />
    </svg>
    <svg
      className="absolute -bottom-28 -left-28 size-[320px] text-ky-primary opacity-[0.1]"
      viewBox="0 0 320 320"
      fill="none"
    >
      <circle cx="160" cy="160" r="150" stroke="currentColor" strokeWidth="1" strokeDasharray="3 7" />
    </svg>
  </div>
));
FormBackdrop.displayName = "FormBackdrop";

// Light/dark for the sign-in screens only. Scoped to this layout (own storage key,
// .dark on the wrapper) so it can never change how the dashboard looks.
const readAuthDark = () => {
  try {
    return LocalStorageUtils.getItem<string>(THEME_STORAGE.authMode) === "dark";
  } catch {
    return false;
  }
};

const ThemeToggle = ({ dark, onToggle }: { dark: boolean; onToggle: () => void }) => (
  <button
    type="button"
    onClick={onToggle}
    aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
    title={dark ? "Light mode" : "Dark mode"}
    className={cn(
      "absolute right-4 top-4 z-10 flex size-9 items-center justify-center rounded-[10px] border border-ky-border bg-ky-bg-surface text-ky-text-secondary",
      "transition-colors hover:text-ky-text focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ky-ring md:right-6 md:top-6",
    )}
  >
    <AnimatePresence mode="wait" initial={false}>
      <motion.span
        key={dark ? "moon" : "sun"}
        initial={{ opacity: 0, rotate: -60, scale: 0.6 }}
        animate={{ opacity: 1, rotate: 0, scale: 1 }}
        exit={{ opacity: 0, rotate: 60, scale: 0.6 }}
        transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
        className="flex"
      >
        {dark ? <Moon className="size-4" /> : <Sun className="size-4" />}
      </motion.span>
    </AnimatePresence>
  </button>
);

/** `aside` replaces the desktop left-panel content (logo and footer stay). */
export const AuthLayout = ({ children, aside }: { children: ReactNode; aside?: ReactNode }) => {
  const [dark, setDark] = useState(readAuthDark);

  useEffect(() => {
    try {
      LocalStorageUtils.setItem(THEME_STORAGE.authMode, dark ? "dark" : "light");
    } catch {
      // Storage can be blocked (private mode); the toggle still works for this visit.
    }
  }, [dark]);

  return (
    <MotionConfig reducedMotion="user">
      <div
        className={cn(
          "flex min-h-svh w-full flex-col bg-ky-bg-surface font-ky-ui text-ky-text transition-colors duration-300 lg:flex-row",
          dark && "dark",
        )}
      >
        <BrandPanel>{aside}</BrandPanel>
        <CompactBrandHeader />
        <main className="relative flex flex-1 flex-col items-center justify-center bg-ky-bg-surface px-6 py-[30px] md:bg-ky-bg-canvas md:px-12 md:py-[52px] lg:w-1/2">
          <FormBackdrop />
          <ThemeToggle dark={dark} onToggle={() => setDark((d) => !d)} />
          {/* No card: the form sits directly on the softly tinted canvas. */}
          <div className="relative w-full max-w-[420px]">{children}</div>
          <LegalFooter className="relative mt-10 text-ky-text-secondary lg:hidden" />
        </main>
      </div>
    </MotionConfig>
  );
};
