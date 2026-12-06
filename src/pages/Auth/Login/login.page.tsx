import { useState } from "react";
import { useNavigate } from "react-router-dom";

import { AuthLayout } from "../components/layout/auth-layout";
import { AuthSteps, useShake } from "../components/layout/auth-steps";
import { OtpCodeStep } from "../components/login/otp-code-step";
import { OtpRequestStep } from "../components/login/otp-request-step";
import { PasswordSignInStep } from "../components/login/password-sign-in-step";
import { saveAuthToken } from "../utils/auth-session";

// ─── Login contract (do not change without updating the backend) ──────────────
// Password: POST /api/auth/login { email, password }
// OTP:      POST /api/auth/login-otp/request { email } → POST /api/auth/login-otp/verify { email, otp }
// Both reply with the token at response.data.doc.token (ApiService unwraps the envelope).
// The token goes in the auth cookie (utils/auth-session.ts), then navigate("/").
// Google: full-page redirect to {VITE_API_URL}/api/auth/google → /auth/callback
//
// This page only switches between the three steps; each step owns its fields,
// errors and API call (components/login/*). Figma: "N1 · Authentication · Light" 01–10.
// ──────────────────────────────────────────────────────────────────────────────

type TStep = "password" | "otp-request" | "otp-code";

export function LoginPage() {
  const navigate = useNavigate();
  const { controls, reject } = useShake();

  const [step, setStep] = useState<TStep>("password");
  // Shared by every step, so switching to OTP keeps what the user typed.
  const [email, setEmail] = useState("");
  const [remember, setRemember] = useState(false);

  const finishSignIn = (token: string) => {
    saveAuthToken(token, remember);
    navigate("/", { replace: true });
  };

  return (
    <AuthLayout>
      <AuthSteps step={step} controls={controls}>
        {step === "password" && (
          <PasswordSignInStep
            email={email}
            onEmailChange={setEmail}
            remember={remember}
            onRememberChange={setRemember}
            onSignedIn={finishSignIn}
            onUseOtp={() => setStep("otp-request")}
            onReject={reject}
          />
        )}
        {step === "otp-request" && (
          <OtpRequestStep
            email={email}
            onEmailChange={setEmail}
            onCodeSent={() => setStep("otp-code")}
            onBack={() => setStep("password")}
            onReject={reject}
          />
        )}
        {step === "otp-code" && (
          <OtpCodeStep
            email={email.trim()}
            onSignedIn={finishSignIn}
            onChangeDestination={() => setStep("otp-request")}
            onReject={reject}
          />
        )}
      </AuthSteps>
    </AuthLayout>
  );
}
