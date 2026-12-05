import { AnimatePresence, motion } from "framer-motion";

import { fadeUp } from "@/lib/motion";
import { Overline } from "../layout/brand-panel-parts";
import { MemberIdCard } from "./member-id-card";
import { SetupProgress, type TSetupStep } from "./setup-progress";

// Register page, desktop left panel: heading + member ID card + setup checklist.
// Everything is derived from `draft` (built in hooks/use-register-form.ts).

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

export const AccountCardPreview = ({ draft }: { draft: TAccountDraft }) => {
  const steps: TSetupStep[] = [
    { id: "name", label: "Your name", done: !!draft.firstName.trim() },
    { id: "email", label: "Work email", done: draft.emailValid },
    { id: "password", label: "Secure password", done: draft.passwordOk },
    { id: "terms", label: "Terms accepted", done: draft.agreed },
  ];
  const complete = steps.every((s) => s.done);

  return (
    <>
      <motion.div variants={fadeUp} className="flex flex-col gap-[7px]">
        <Overline className="tracking-[0.08em] text-slate-400">Your Kyra account</Overline>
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

      <MemberIdCard draft={draft} complete={complete} />
      <SetupProgress steps={steps} />
    </>
  );
};
