import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Moon, Sun } from "lucide-react";

import { useThemeMode } from "@/hooks/use-theme";
import { cn } from "@/lib/utils";

// One button: sun in light mode, moon in dark. A click switches to the other and saves it.
// New visitors start on System (follows the device) until they click; picking System
// again belongs in Settings → Appearance (Figma), not in this quick toggle.

export const KyraThemeToggle = ({ className }: { className?: string }) => {
  const { resolved, setMode } = useThemeMode();
  const reduceMotion = useReducedMotion();
  const dark = resolved === "dark";
  const next = dark ? "light" : "dark";

  return (
    <motion.button
      type="button"
      onClick={() => setMode(next)}
      aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
      aria-pressed={dark}
      title={dark ? "Light mode" : "Dark mode"}
      whileTap={reduceMotion ? undefined : { scale: 0.9 }}
      className={cn(
        "relative flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-[10px] border border-ky-border bg-ky-bg-surface text-ky-text-secondary",
        "transition-colors duration-300 hover:text-ky-text focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ky-ring",
        className,
      )}
    >
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={dark ? "moon" : "sun"}
          // Sun sets down-right while the moon rises from the top-left (and back).
          initial={reduceMotion ? { opacity: 0 } : { opacity: 0, rotate: -90, scale: 0.4, x: -6, y: -10 }}
          animate={{ opacity: 1, rotate: 0, scale: 1, x: 0, y: 0 }}
          exit={reduceMotion ? { opacity: 0 } : { opacity: 0, rotate: 90, scale: 0.4, x: 6, y: 10 }}
          transition={{ type: "spring", stiffness: 420, damping: 26, opacity: { duration: 0.18 } }}
          className="flex"
          aria-hidden
        >
          {dark ? <Moon className="size-4" /> : <Sun className="size-4" />}
        </motion.span>
      </AnimatePresence>
    </motion.button>
  );
};
