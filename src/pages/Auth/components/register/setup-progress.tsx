import { motion } from "framer-motion";
import { Check } from "lucide-react";

import { fadeUp } from "@/lib/motion";
import { cn } from "@/lib/utils";

// Checklist under the ID card: "Setting up your account · 2 of 4".

export type TSetupStep = { id: string; label: string; done: boolean };

const SOFT = [0.22, 1, 0.36, 1] as const;

export const SetupProgress = ({ steps }: { steps: TSetupStep[] }) => {
  const doneCount = steps.filter((s) => s.done).length;

  return (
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
  );
};
