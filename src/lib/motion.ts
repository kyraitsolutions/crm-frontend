// Shared animation presets for the Kyra design system, built on framer-motion
// (already used across the app). Import these instead of writing one-off timings,
// so motion stays consistent between modules.
//
// Reduced motion: wrap pages in <MotionConfig reducedMotion="user"> (see AuthLayout).
// framer-motion then drops transform animations and keeps opacity fades, which
// matches the design rule "replace slide and scale animations with fades".
import type { Transition, Variants } from "framer-motion";

export const MOTION_EASE = {
  standard: [0.2, 0, 0, 1] as const,
  // Long, soft landing (ease-out-quint-like): reads calmer than a sharp stop.
  emphasized: [0.22, 1, 0.36, 1] as const,
  exit: [0.4, 0, 1, 1] as const,
};

export const MOTION_DURATION = {
  fast: 0.18,
  base: 0.32,
  slow: 0.6,
};

export const baseTransition: Transition = {
  duration: MOTION_DURATION.base,
  ease: MOTION_EASE.standard,
};

/** Fade + small rise. Use for cards, form blocks and page sections. */
export const fadeUp: Variants = {
  hidden: { opacity: 0, y: 12 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: MOTION_DURATION.slow, ease: MOTION_EASE.emphasized },
  },
};

export const fadeIn: Variants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: baseTransition },
  exit: { opacity: 0, transition: { duration: MOTION_DURATION.fast, ease: MOTION_EASE.exit } },
};

/** Parent that reveals its children one after another. */
export const staggerContainer = (stagger = 0.09, delay = 0): Variants => ({
  hidden: {},
  visible: { transition: { staggerChildren: stagger, delayChildren: delay } },
});

/** Inline alert / error message entering above a form. */
export const alertSlide: Variants = {
  hidden: { opacity: 0, height: 0, y: -4 },
  visible: { opacity: 1, height: "auto", y: 0, transition: { duration: MOTION_DURATION.base, ease: MOTION_EASE.emphasized } },
  exit: { opacity: 0, height: 0, transition: { duration: MOTION_DURATION.fast, ease: MOTION_EASE.exit } },
};

/** Horizontal shake for a rejected submit (e.g. wrong password). */
export const shake: Variants = {
  idle: { x: 0 },
  shake: { x: [0, -8, 8, -6, 6, -2, 0], transition: { duration: 0.4 } },
};

/** Slow, endless drift for decorative background shapes. */
/** Spread on a motion element: <motion.div {...floatLoop(20, 14)} /> */
export const floatLoop = (distance = 16, duration = 12) => ({
  animate: { y: [0, -distance, 0] },
  transition: { duration, repeat: Infinity, ease: "easeInOut" } satisfies Transition,
});
