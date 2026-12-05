import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Check, KeyRound, Mail, Phone, ShieldCheck, UserRound } from "lucide-react";
import { memo, type ReactNode } from "react";

import { fadeUp } from "@/lib/motion";
import { cn } from "@/lib/utils";

// Register page, desktop left panel: a Kyra member ID card that "prints" itself as
// the user fills the form. Values update live as they type; only the empty ↔ filled
// switch is animated (not every keystroke), so typing stays smooth.

export type TAccountDraft = {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  /** 0–4 from the password strength meter. */
  strength: number;
  emailValid: boolean;
  passwordOk: boolean;
  agreed: boolean;
};

const SOFT = [0.22, 1, 0.36, 1] as const;

const Overline = ({ children, className }: { children: ReactNode; className?: string }) => (
  <p className={cn("text-[11px] font-medium uppercase leading-4 tracking-[0.08em]", className)}>{children}</p>
);

/** Shimmering placeholder bar shown until a field has a value. */
const Skeleton = ({ className }: { className?: string }) => (
  <span
    aria-hidden
    className={cn(
      "block h-3 rounded-full bg-[length:200%_100%] bg-gradient-to-r from-white/[0.06] via-white/[0.14] to-white/[0.06] animate-[ky-skeleton_2.4s_ease-in-out_infinite]",
      className,
    )}
  />
);

/** Crossfades between the skeleton and the live value only when "filled" flips. */
const LiveValue = ({ value, placeholder, className }: { value: string; placeholder: ReactNode; className?: string }) => (
  <AnimatePresence mode="wait" initial={false}>
    {value ? (
      <motion.span
        key="value"
        initial={{ opacity: 0, y: 4, filter: "blur(2px)" }}
        animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
        exit={{ opacity: 0, y: -4 }}
        transition={{ duration: 0.45, ease: SOFT }}
        className={cn("block truncate", className)}
      >
        {value}
      </motion.span>
    ) : (
      <motion.span
        key="placeholder"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.35 }}
        className="block"
      >
        {placeholder}
      </motion.span>
    )}
  </AnimatePresence>
);

const CardField = ({ icon, label, children }: { icon: ReactNode; label: string; children: ReactNode }) => (
  <div className="flex min-w-0 items-center gap-2.5">
    <span className="flex size-7 shrink-0 items-center justify-center rounded-[8px] bg-white/[0.06] text-[var(--ky-brand-400)] ring-1 ring-inset ring-white/10">
      {icon}
    </span>
    <div className="min-w-0 flex-1">
      <p className="text-[10px] uppercase leading-3 tracking-[0.08em] text-slate-500">{label}</p>
      <div className="mt-1 text-[13px] leading-4 text-slate-100">{children}</div>
    </div>
  </div>
);

/** Stable pseudo member number from the email, so it doesn't flicker while typing other fields. */
const memberNumber = (email: string) => {
  if (!email) return "••••";
  let hash = 0;
  for (const ch of email.toLowerCase()) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return String(hash % 10000).padStart(4, "0");
};

export const AccountCardPreview = memo(({ draft }: { draft: TAccountDraft }) => {
  const reduceMotion = useReducedMotion();
  const fullName = [draft.firstName.trim(), draft.lastName.trim()].filter(Boolean).join(" ");
  const initials =
    (draft.firstName.trim()[0] ?? "") + (draft.lastName.trim()[0] ?? "");

  const steps = [
    { id: "name", label: "Your name", done: !!draft.firstName.trim() },
    { id: "email", label: "Work email", done: draft.emailValid },
    { id: "password", label: "Secure password", done: draft.passwordOk },
    { id: "terms", label: "Terms accepted", done: draft.agreed },
  ];
  const doneCount = steps.filter((s) => s.done).length;
  const complete = doneCount === steps.length;

  return (
    <>
      <motion.div variants={fadeUp} className="flex flex-col gap-[7px]">
        <Overline className="text-slate-400">Your Kyra account</Overline>
        <h1 className="font-ky-heading text-[32px] font-semibold leading-10 text-white">
          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={complete ? "ready" : "draft"}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.5, ease: SOFT }}
              className="block"
            >
              {complete ? "Your account is ready to go" : "Your account is taking shape"}
            </motion.span>
          </AnimatePresence>
        </h1>
      </motion.div>

      {/* The ID card */}
      <motion.div variants={fadeUp} className="relative">
        <div
          className="relative overflow-hidden rounded-[18px] p-5 ring-1 ring-inset ring-white/10 shadow-[0_30px_60px_-30px_rgba(0,0,0,0.8)]"
          style={{
            backgroundColor: "#141C2F",
            backgroundImage:
              "radial-gradient(90% 70% at 100% 0%, color-mix(in srgb, var(--ky-brand-500) 28%, transparent) 0%, transparent 60%)," +
              "radial-gradient(70% 60% at 0% 100%, color-mix(in srgb, #6366F1 16%, transparent) 0%, transparent 65%)",
          }}
        >
          {/* Fine guilloché-style lines, static. */}
          <svg aria-hidden className="pointer-events-none absolute inset-0 size-full opacity-[0.07]" preserveAspectRatio="none">
            <defs>
              <pattern id="ky-card-lines" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
                <line x1="0" y1="0" x2="0" y2="14" stroke="white" strokeWidth="1" />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#ky-card-lines)" />
          </svg>

          {/* One soft light sweep when the card completes. */}
          <AnimatePresence>
            {complete && !reduceMotion && (
              <motion.span
                key="sweep"
                aria-hidden
                className="pointer-events-none absolute inset-y-0 -left-1/2 w-1/2 bg-gradient-to-r from-transparent via-white/[0.14] to-transparent"
                initial={{ x: "0%", opacity: 0 }}
                animate={{ x: "320%", opacity: [0, 1, 0] }}
                transition={{ duration: 1.6, ease: "easeInOut" }}
              />
            )}
          </AnimatePresence>

          <div className="relative flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="flex size-6 items-center justify-center rounded-[7px] bg-ky-primary font-ky-heading text-xs font-semibold text-white">
                K
              </span>
              <Overline className="text-slate-300">Kyra member ID</Overline>
            </div>
            <motion.span
              layout
              transition={{ duration: 0.45, ease: SOFT }}
              className={cn(
                "flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium leading-4 transition-colors duration-500",
                complete ? "bg-[#16A34A]/20 text-[#4ADE80]" : "bg-white/[0.08] text-slate-300",
              )}
            >
              {complete ? <ShieldCheck className="size-3" aria-hidden /> : <span className="size-1.5 animate-pulse rounded-full bg-[var(--ky-brand-400)]" />}
              {complete ? "Ready" : "Creating…"}
            </motion.span>
          </div>

          <div className="relative mt-5 flex items-center gap-4">
            <span className="relative flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-[var(--ky-brand-400)] to-[var(--ky-brand-600)] font-ky-heading text-lg font-semibold uppercase text-white shadow-[0_8px_24px_-8px_var(--ky-brand-500)]">
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={initials || "empty"}
                  initial={{ opacity: 0, scale: 0.7 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.7 }}
                  transition={{ duration: 0.35, ease: SOFT }}
                  className="flex"
                >
                  {initials || <UserRound className="size-6 opacity-80" aria-hidden />}
                </motion.span>
              </AnimatePresence>
            </span>
            <div className="min-w-0 flex-1">
              <LiveValue
                value={fullName}
                placeholder={<Skeleton className="h-4 w-40" />}
                className="font-ky-heading text-xl font-semibold leading-7 text-white"
              />
              <p className="mt-1 text-xs leading-4 text-slate-400">Workspace owner</p>
            </div>
          </div>

          <div className="relative mt-5 grid grid-cols-2 gap-x-4 gap-y-3.5">
            <div className="col-span-2">
              <CardField icon={<Mail className="size-3.5" aria-hidden />} label="Work email">
                <LiveValue value={draft.email.trim()} placeholder={<Skeleton className="w-48" />} />
              </CardField>
            </div>
            <CardField icon={<Phone className="size-3.5" aria-hidden />} label="Phone">
              <LiveValue value={draft.phone.trim()} placeholder={<span className="text-slate-500">Optional</span>} />
            </CardField>
            <CardField icon={<KeyRound className="size-3.5" aria-hidden />} label="Security">
              <div className="flex h-4 items-center gap-1" aria-label={`Password strength ${draft.strength} of 4`}>
                {[1, 2, 3, 4].map((bar) => (
                  <span key={bar} className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/[0.08]">
                    <span
                      className={cn(
                        "block h-full origin-left rounded-full transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]",
                        draft.strength >= 3 ? "bg-[#4ADE80]" : draft.strength === 2 ? "bg-[#FBBF24]" : "bg-[var(--ky-brand-400)]",
                        draft.strength >= bar ? "scale-x-100" : "scale-x-0",
                      )}
                    />
                  </span>
                ))}
              </div>
            </CardField>
          </div>

          <div className="relative mt-5 flex items-center justify-between border-t border-dashed border-white/10 pt-3.5 font-ky-mono text-[11px] tracking-[0.12em] text-slate-400">
            <span>KY-{new Date().getFullYear()}-{memberNumber(draft.email.trim())}</span>
            <span>Member since {new Date().toLocaleString("en-US", { month: "short", year: "numeric" })}</span>
          </div>
        </div>
      </motion.div>

      {/* Progress */}
      <motion.div variants={fadeUp} className="flex flex-col gap-3">
        <div className="flex items-center justify-between text-xs leading-4">
          <span className="text-slate-400">Setting up your account</span>
          <span className="tabular-nums text-slate-300">
            {doneCount} of {steps.length}
          </span>
        </div>
        <div className="h-1 overflow-hidden rounded-full bg-white/[0.08]">
          <motion.div
            className="h-full origin-left rounded-full bg-gradient-to-r from-[var(--ky-brand-500)] to-[var(--ky-brand-400)]"
            initial={false}
            animate={{ scaleX: doneCount / steps.length }}
            transition={{ duration: 0.9, ease: SOFT }}
          />
        </div>
        <ul className="grid grid-cols-2 gap-x-4 gap-y-2">
          {steps.map((step) => (
            <li
              key={step.id}
              className={cn(
                "flex items-center gap-2 text-sm leading-5 transition-colors duration-500",
                step.done ? "text-white" : "text-slate-500",
              )}
            >
              <span
                className={cn(
                  "flex size-[18px] items-center justify-center rounded-full border transition-[background-color,border-color] duration-500",
                  step.done ? "border-ky-primary bg-ky-primary" : "border-white/20",
                )}
              >
                <Check
                  aria-hidden
                  strokeWidth={3}
                  className={cn(
                    "size-3 text-white transition-[opacity,transform] duration-500",
                    step.done ? "scale-100 opacity-100" : "scale-50 opacity-0",
                  )}
                />
              </span>
              {step.label}
            </li>
          ))}
        </ul>
      </motion.div>
    </>
  );
});
AccountCardPreview.displayName = "AccountCardPreview";
