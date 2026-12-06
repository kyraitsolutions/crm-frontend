import { useState } from "react";

import { AuthLayout } from "../components/layout/auth-layout";
import { AuthSteps, useShake } from "../components/layout/auth-steps";
import { CheckInboxStep } from "../components/recovery/check-inbox-step";
import { ForgotEmailStep } from "../components/recovery/forgot-email-step";
import { PasswordUpdated } from "../components/recovery/password-updated";
import { ResetLinkProblem } from "../components/recovery/reset-link-problem";
import { SetPasswordStep } from "../components/recovery/set-password-step";
import type { TResetLinkError } from "../utils/auth-errors";

// ─── Password recovery contract (do not change without updating the backend) ──
// 1. POST /api/auth/forgot-password { email }        → 201, same reply for unknown emails
// 2a. Email link → /reset-password#token=…           (ResetPassword page)
// 2b. POST /api/auth/verify-otp { email, otp }       → data.doc = reset token (this page)
// 3. POST /api/auth/reset-password { resetToken, newPassword } → 201
// Figma "N1 · Authentication" 13–16.
// ──────────────────────────────────────────────────────────────────────────────

type TStep = "email" | "inbox" | "password" | "link-problem" | "done";

const ForgotPasswordPage = () => {
  const { controls, reject } = useShake();
  const [step, setStep] = useState<TStep>("email");
  const [email, setEmail] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [linkError, setLinkError] = useState<TResetLinkError | null>(null);

  return (
    <AuthLayout>
      <AuthSteps step={step} controls={controls}>
        {step === "email" && <ForgotEmailStep email={email} onEmailChange={setEmail} onSent={() => setStep("inbox")} onReject={reject} />}
        {step === "inbox" && (
          <CheckInboxStep
            email={email.trim()}
            onCodeVerified={(token) => {
              setResetToken(token);
              setStep("password");
            }}
            onChangeEmail={() => setStep("email")}
            onReject={reject}
          />
        )}
        {step === "password" && (
          <SetPasswordStep
            resetToken={resetToken}
            onUpdated={() => {
              setResetToken("");
              setStep("done");
            }}
            onLinkError={(error) => {
              setLinkError(error);
              setStep("link-problem");
            }}
            onReject={reject}
          />
        )}
        {step === "link-problem" && linkError && <ResetLinkProblem error={linkError} />}
        {step === "done" && <PasswordUpdated />}
      </AuthSteps>
    </AuthLayout>
  );
};

export default ForgotPasswordPage;
