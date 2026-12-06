import { useState } from "react";

import { useSendResetEmail } from "../../hooks/use-send-reset-email";
import type { TAuthAlert } from "../../utils/auth-errors";
import { validateEmail } from "../../utils/auth-validation";
import { AuthAlertSlot } from "../form/auth-alert";
import { AuthPrimaryButton, AuthTextLink } from "../form/auth-buttons";
import { AuthField } from "../form/auth-field";
import { AuthHeading } from "../form/auth-heading";

// Figma 13 · Forgot password. Contract: POST /api/auth/forgot-password { email } →
// same reply whether or not the account exists (no "not registered" message).

type TProps = {
  email: string;
  onEmailChange: (email: string) => void;
  onSent: () => void;
  onReject: () => void;
};

export const ForgotEmailStep = ({ email, onEmailChange, onSent, onReject }: TProps) => {
  const { send, sending } = useSendResetEmail();
  const [emailError, setEmailError] = useState<string>();
  const [alert, setAlert] = useState<TAuthAlert | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (sending) return;

    const trimmed = email.trim();
    const error = validateEmail(trimmed, "Enter your work email.");
    setEmailError(error);
    if (error) return onReject();

    const failure = await send(trimmed);
    if (failure) {
      setAlert(failure);
      return onReject();
    }
    onSent();
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
      <AuthHeading title="Forgot password?" description="Enter your work email and I’ll send you a link to reset your password." />

      <AuthAlertSlot alert={alert} />

      <AuthField
        id="forgot-email"
        name="email"
        label="Work email"
        type="email"
        inputMode="email"
        autoComplete="username"
        placeholder="Enter your work email"
        autoFocus
        value={email}
        error={emailError}
        onChange={(e) => {
          onEmailChange(e.target.value);
          setEmailError(undefined);
          setAlert(null);
        }}
      />

      <AuthPrimaryButton type="submit" loading={sending} loadingText="Sending link…">
        Send reset link
      </AuthPrimaryButton>

      <AuthTextLink to="/login" className="self-center">
        Back to sign in
      </AuthTextLink>
    </form>
  );
};
