import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { memo, useCallback, useState } from "react";

import { fadeUp } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { BENEFITS, BenefitIcon, Overline, type TBenefitId } from "./brand-panel-parts";
import { PREVIEWS, panelVariants } from "./product-previews";

/** How long each benefit stays selected before the panel moves to the next one. */
const ROTATE_MS = 6500;

/** Default left-panel content: benefit tabs that drive a product preview. */
export const BenefitShowcase = memo(() => {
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

  // Auto-rotation: the outline's CSS animation is the timer (onAnimationEnd → next),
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
