import { AnimatePresence, motion } from "framer-motion";
import { Moon, Sun } from "lucide-react";

import { cn } from "@/lib/utils";

/** Sun/moon button in the top-right corner of the auth screens. */
export const ThemeToggle = ({ dark, onToggle }: { dark: boolean; onToggle: () => void }) => (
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
