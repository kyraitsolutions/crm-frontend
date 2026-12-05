import { useState } from "react";

import { OtpCodeInput } from "@/components/kyra";
import { useCountdown } from "@/hooks/use-countdown";
import { AuthService } from "@/services";
import type { ApiError } from "@/types";
import { useSendLoginCode } from "../../hooks/use-send-login-code";
import { toCodeError, type TAuthAlert, type TCodeError } from "../../utils/auth-errors";
import { OTP_LENGTH } from "../../utils/auth-validation";
import { AuthAlertSlot } from "../form/auth-alert";
import { AuthLinkButton, AuthPrimaryButton } from "../form/auth-buttons";
import { AuthHeading } from "../form/auth-heading";

// Figma 08–10: enter code, invalid code, expired code.
// Contract: POST /api/auth/login-otp/verify { email, otp } → result.doc.token.

const authService = new AuthService();
const RESEND_SECONDS = 30;

type TProps = {
  /** Trimmed email the code was sent to. */
  email: string;
  onSignedIn: (token: string) => void;
  onChangeDestination: () => void;
  onReject: () => void;
};

export const OtpCodeStep = ({ email, onSignedIn, onChangeDestination, onReject }: TProps) => {
  const { send, sending } = useSendLoginCode();
  // The code was just sent when this step mounts, so the resend timer starts running.
  const resend = useCountdown(RESEND_SECONDS);
  const [code, setCode] = useState("");
  const [codeError, setCodeError] = useState<TCodeError | null>(null);
  const [resendAlert, setResendAlert] = useState<TAuthAlert | null>(null);
  const [verifying, setVerifying] = useState(false);

  const loading = verifying || sending;
  const expired = codeError?.kind === "expired";

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading || code.length !== OTP_LENGTH) return;

    try {
      setVerifying(true);
      setCodeError(null);
      const response = await authService.verifyLoginOtp({ email, otp: code });
      const token = response.data?.doc?.token;
      if (response.status === 200 && token) return onSignedIn(token);
      setCodeError(toCodeError({ message: response.message }));
    } catch (err) {
      const error = toCodeError(err as ApiError);
      setCodeError(error);
      if (error.kind === "expired") setCode("");
      onReject();
    } finally {
      setVerifying(false);
    }
  };

  const handleResend = async () => {
    if (loading || resend.running) return;
    const failure = await send(email);
    setResendAlert(failure);
    if (failure) return;
    setCode("");
    setCodeError(null);
    resend.start(RESEND_SECONDS);
  };

  return (
    <form onSubmit={handleVerify} noValidate className="flex flex-col gap-4">
      <AuthHeading title="Enter your sign-in code" description={`Enter the six-digit code sent to ${email}.`} />

      <AuthAlertSlot alert={codeError ?? resendAlert} />

      <OtpCodeInput
        value={code}
        length={OTP_LENGTH}
        invalid={codeError?.kind === "invalid"}
        disabled={expired}
        autoFocus
        onChange={(value) => {
          setCode(value);
          if (codeError?.kind === "invalid") setCodeError(null);
        }}
      />

      <AuthPrimaryButton type="submit" loading={verifying} loadingText="Verifying…" blocked={expired || code.length !== OTP_LENGTH}>
        Verify and sign in
      </AuthPrimaryButton>

      {resend.running ? (
        <p className="text-center text-sm font-medium leading-5 text-ky-text-secondary" aria-live="polite">
          Resend in {resend.label}
        </p>
      ) : (
        <AuthLinkButton onClick={handleResend} disabled={loading}>
          Resend code
        </AuthLinkButton>
      )}

      <AuthLinkButton onClick={onChangeDestination}>Use a different phone or email</AuthLinkButton>
    </form>
  );
};
