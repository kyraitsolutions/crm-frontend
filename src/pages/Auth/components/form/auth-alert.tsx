import { AnimatePresence, motion } from "framer-motion";
import type { ReactNode } from "react";

import alertIcon from "@/assets/auth/alert.svg";
import mailIcon from "@/assets/auth/mail.svg";
import { alertSlide } from "@/lib/motion";
import { cn } from "@/lib/utils";
import type { TAlertTone, TAuthAlert } from "../../utils/auth-errors";

type TAuthAlertProps = { tone: TAlertTone; title: string; children?: ReactNode; action?: ReactNode };

/** Inline danger/warning message (role="alert"). */
export const AuthAlert = ({ tone, title, children, action }: TAuthAlertProps) => (
  <div role="alert" className={cn("flex items-start gap-2.5 rounded-[10px] p-3", tone === "danger" ? "bg-ky-danger-bg" : "bg-ky-warning-bg")}>
    <img src={tone === "danger" ? alertIcon : mailIcon} alt="" width={18} height={18} className="mt-px size-[18px] shrink-0" />
    <div className="flex min-w-0 flex-1 flex-col gap-1">
      <p className={cn("text-sm font-medium leading-5", tone === "danger" ? "text-ky-danger" : "text-ky-warning")}>{title}</p>
      {children && <p className="text-xs leading-4 text-ky-text">{children}</p>}
      {action}
    </div>
  </div>
);

/** Slides an alert in/out so the form doesn't jump. Pass `null` to hide. */
export const AuthAlertSlot = ({ alert, action }: { alert: TAuthAlert | null; action?: ReactNode }) => (
  <AnimatePresence initial={false}>
    {alert && (
      <motion.div key={alert.title} variants={alertSlide} initial="hidden" animate="visible" exit="exit" className="overflow-hidden">
        <AuthAlert tone={alert.tone} title={alert.title} action={action}>
          {alert.message}
        </AuthAlert>
      </motion.div>
    )}
  </AnimatePresence>
);
