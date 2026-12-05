import { MotionConfig, motion } from "framer-motion";
import { CheckCheck, TrendingUp } from "lucide-react";
import type { ReactNode } from "react";

import { fadeUp, floatLoop, staggerContainer } from "@/lib/motion";

// Desktop: 50/50 split, brand panel left + form right. Below lg: form only.
// Shared by every auth screen (login, register, forgot/reset password, OTP).

type AuthLayoutProps = {
  children: ReactNode;
  /** Overline + headline on the brand panel. */
  eyebrow?: string;
  headline?: ReactNode;
  description?: string;
};

export const KyraLogo = ({ inverted = false }: { inverted?: boolean }) => (
  <div className="flex items-center gap-2.5">
    <span className="flex size-9 items-center justify-center rounded-ky-md bg-ky-primary font-ky-heading text-lg font-bold text-ky-primary-foreground">
      K
    </span>
    <span
      className={`font-ky-heading text-lg font-semibold tracking-tight ${inverted ? "text-white" : "text-ky-text"}`}
    >
      Kyra AI CRM
    </span>
  </div>
);

const BrandPanel = ({ eyebrow, headline, description }: Omit<AuthLayoutProps, "children">) => (
  <aside className="relative hidden w-1/2 flex-col justify-between overflow-hidden bg-[#0F172A] p-12 lg:flex">
    {/* Decorative brand glows */}
    <motion.div
      aria-hidden
      className="pointer-events-none absolute -right-24 -top-24 size-96 rounded-full opacity-40 blur-3xl"
      style={{ background: "radial-gradient(circle, var(--ky-brand-600), transparent 70%)" }}
      {...floatLoop(24, 14)}
    />
    <motion.div
      aria-hidden
      className="pointer-events-none absolute -bottom-32 -left-20 size-80 rounded-full opacity-25 blur-3xl"
      style={{ background: "radial-gradient(circle, var(--ky-brand-400), transparent 70%)" }}
      {...floatLoop(18, 11)}
    />

    <motion.div
      className="relative z-10"
      variants={staggerContainer(0.08)}
      initial="hidden"
      animate="visible"
    >
      <motion.div variants={fadeUp}>
        <KyraLogo inverted />
      </motion.div>

      {eyebrow && (
        <motion.p
          variants={fadeUp}
          className="mt-16 text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--ky-brand-300)]"
        >
          {eyebrow}
        </motion.p>
      )}
      {headline && (
        <motion.h1
          variants={fadeUp}
          className="mt-3 max-w-md font-ky-heading text-[32px] font-semibold leading-10 text-white"
        >
          {headline}
        </motion.h1>
      )}
      {description && (
        <motion.p variants={fadeUp} className="mt-4 max-w-sm font-ky-ui text-sm leading-5 text-slate-400">
          {description}
        </motion.p>
      )}
    </motion.div>

    {/* Product preview: a KPI card and a WhatsApp chat row */}
    <motion.div
      aria-hidden
      className="relative z-10 mx-auto w-full max-w-sm space-y-3"
      variants={staggerContainer(0.12, 0.3)}
      initial="hidden"
      animate="visible"
    >
      <motion.div
        variants={fadeUp}
        className="rounded-ky-lg border border-white/10 bg-white/5 p-4 backdrop-blur-sm"
      >
        <p className="font-ky-ui text-xs text-slate-400">Total leads</p>
        <div className="mt-1 flex items-end justify-between">
          <span className="font-ky-ui text-[28px] font-semibold leading-[34px] tabular-nums text-white">2,480</span>
          <span className="flex items-center gap-1 rounded-full bg-green-500/15 px-2 py-0.5 font-ky-ui text-xs font-medium text-green-400">
            <TrendingUp className="size-3" /> 12.4%
          </span>
        </div>
      </motion.div>
      <motion.div
        variants={fadeUp}
        className="flex items-center gap-3 rounded-ky-lg border border-white/10 bg-white/5 p-4 backdrop-blur-sm"
      >
        <span className="relative flex size-10 shrink-0 items-center justify-center rounded-full bg-[var(--ky-brand-100)] font-ky-ui text-sm font-semibold text-[var(--ky-brand-800)]">
          PS
          <span className="absolute -bottom-0.5 -right-0.5 size-3.5 rounded-full border-2 border-[#0F172A] bg-[#25D366]" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-ky-ui text-sm font-medium text-white">Priya Sharma</p>
          <p className="truncate font-ky-ui text-xs text-slate-400">Can you share the Pro plan pricing?</p>
        </div>
        <CheckCheck className="size-4 shrink-0 text-[#53BDEB]" />
      </motion.div>
    </motion.div>

    <p className="relative z-10 font-ky-ui text-xs text-slate-500">
      © {new Date().getFullYear()} Kyra AI CRM · Privacy · Terms
    </p>
  </aside>
);

export const AuthLayout = ({ children, ...panel }: AuthLayoutProps) => (
  <MotionConfig reducedMotion="user">
    <div className="flex min-h-svh w-full bg-ky-bg-canvas font-ky-ui text-ky-text">
      <BrandPanel {...panel} />
      <main className="flex flex-1 items-center justify-center px-4 py-10 sm:px-6">
        <div className="w-full max-w-[400px]">{children}</div>
      </main>
    </div>
  </MotionConfig>
);
