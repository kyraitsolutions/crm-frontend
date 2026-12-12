import { useEffect, useState } from "react";

import { KyraLoader } from "@/components/Loader/kyra-loader";
import { AuthService } from "@/services";
import type { ApiError } from "@/types";
import { AuthLayout } from "../components/layout/auth-layout";
import { AuthSteps, useShake } from "../components/layout/auth-steps";
import { PasswordUpdated } from "../components/recovery/password-updated";
import { ResetLinkProblem } from "../components/recovery/reset-link-problem";
import { SetPasswordStep } from "../components/recovery/set-password-step";
import { toResetLinkError, type TResetLinkError } from "../utils/auth-errors";

// Opened from the reset email: /reset-password#token=…  (a #fragment never reaches a server
// or a Referer header). The token is read once, removed from the address bar, then checked
// with POST /api/auth/reset-password/check before the form is shown.
// Public whether or not someone is signed in on this browser.

const authService = new AuthService();

type TStep = "checking" | "password" | "link-problem" | "done";

/** Reads the token from #token= (or ?token= for hand-edited links) and strips it from the URL. */
const takeTokenFromUrl = (): string => {
  const { hash, search, pathname } = window.location;
  const token = new URLSearchParams(hash.replace(/^#/, "")).get("token") ?? new URLSearchParams(search).get("token") ?? "";
  if (token) window.history.replaceState(window.history.state, "", pathname);
  return token.trim();
};

export const ResetPasswordPage = () => {
  const { controls, reject } = useShake();
  const [resetToken] = useState(takeTokenFromUrl);
  const [step, setStep] = useState<TStep>(resetToken ? "checking" : "link-problem");
  const [linkError, setLinkError] = useState<TResetLinkError | null>(
    resetToken ? null : toResetLinkError({ status: 400, message: "" } as ApiError),
  );

  useEffect(() => {
    if (!resetToken) return;
    let cancelled = false;
    authService
      .checkResetToken(resetToken)
      .then(() => !cancelled && setStep("password"))
      .catch((err) => {
        if (cancelled) return;
        setLinkError(toResetLinkError(err as ApiError));
        setStep("link-problem");
      });
    return () => {
      cancelled = true;
    };
  }, [resetToken]);

  return (
    <AuthLayout>
      <AuthSteps step={step} controls={controls}>
        {step === "checking" && (
          <div className="flex justify-center py-16">
            <KyraLoader label="Checking your reset link" />
          </div>
        )}
        {step === "password" && (
          <SetPasswordStep
            resetToken={resetToken}
            onUpdated={() => setStep("done")}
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
