import { motion } from "framer-motion";

import { fadeUp, shake, staggerContainer } from "@/lib/motion";
import { AuthLayout } from "../components/layout/auth-layout";
import { AccountCardPreview } from "../components/register/account-card-preview";
import { RegisterForm } from "../components/register/register-form";
import { useRegisterForm } from "../hooks/use-register-form";

// Sign-up page: the form on the right, a live "member ID card" on the desktop left panel.
// Logic: hooks/use-register-form.ts · Form: components/register/register-form.tsx
// Card:  components/register/account-card-preview.tsx

export function Register() {
  const controller = useRegisterForm();

  return (
    <AuthLayout aside={<AccountCardPreview draft={controller.draft} />}>
      <motion.div variants={staggerContainer(0.08)} initial="hidden" animate="visible">
        <motion.div variants={fadeUp}>
          <motion.div variants={shake} initial="idle" animate={controller.shakeControls}>
            <RegisterForm controller={controller} />
          </motion.div>
        </motion.div>
      </motion.div>
    </AuthLayout>
  );
}
