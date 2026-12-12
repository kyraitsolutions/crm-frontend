import { AnimatePresence, motion, useAnimationControls } from "framer-motion";
import { useCallback, type ReactNode } from "react";

import { fadeUp, shake, staggerContainer } from "@/lib/motion";

/** Cross-fades between steps of a multi-step auth form (keyed by `step`) and owns the "shake on reject". */
export const AuthSteps = ({ step, controls, children }: { step: string; controls: ReturnType<typeof useAnimationControls>; children: ReactNode }) => (
  <AnimatePresence mode="wait" initial={false}>
    <motion.div
      key={step}
      variants={staggerContainer(0.08)}
      initial="hidden"
      animate="visible"
      exit={{ opacity: 0, transition: { duration: 0.2 } }}
    >
      <motion.div variants={fadeUp}>
        <motion.div variants={shake} initial="idle" animate={controls}>
          {children}
        </motion.div>
      </motion.div>
    </motion.div>
  </AnimatePresence>
);

/** `const { controls, reject } = useShake()` → <AuthSteps controls={controls}> and call reject() on errors. */
export const useShake = () => {
  const controls = useAnimationControls();
  const reject = useCallback(() => void controls.start("shake"), [controls]);
  return { controls, reject };
};
