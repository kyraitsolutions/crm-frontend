import { Mail } from "lucide-react";
import { useState } from "react";

import { OtpCodeInput } from "@/components/kyra";
import { useCountdown } from "@/hooks/use-countdown";
import { AuthService } from "@/services";
import type { ApiError } from "@/types";
import { useSendResetEmail } from "../../hooks/use-send-reset-email";
import { toCodeError, type TAuthAlert, type TCodeError } from "../../utils/auth-errors";
import { OTP_LENGTH } from "../../utils/auth-validation";
import { mailProviderFor } from "../../utils/mail-provider";
import { AuthAlertSlot } from "../form/auth-alert";
import { AuthLinkButton, AuthOutlineButton, AuthPrimaryButton, AuthTextLink } from "../form/auth-buttons";
import { AuthHeading } from "../form/auth-heading";
import { RecoveryIllustration } from "./recovery-illustration";

// Figma 14 · Check your inbox. The email has a one-click link (handled by /reset-password)
// and the same six-digit code, for people who open the email on another device.
// Code contract: POST /api/auth/verify-otp { email, otp } → data.doc = reset token.

const authService = new AuthService();
const RESEND_SECONDS = 30;

type TProps = {
  /** Trimmed email the link was sent to. */
  email: string;
  onCodeVerified: (resetToken: string) => void;
  onChangeEmail: () => void;
  onReject: () => void;
};

export const CheckInboxStep = ({ email, onCodeVerified, onChangeEmail, onReject }: TProps) => {
  const { send, sending } = useSendResetEmail();
  // The email was just sent when this step mounts, so the resend timer starts running.
  const resend = useCountdown(RESEND_SECONDS);
  const provider = mailProviderFor(email);

  const [showCode, setShowCode] = useState(false);
  const [code, setCode] = useState("");
  const [codeError, setCodeError] = useState<TCodeError | null>(null);
  const [notice, setNotice] = useState<TAuthAlert | null>(null);
  const [verifying, setVerifying] = useState(false);

  const expired = codeError?.kind === "expired";

  const handleResend = async () => {
    if (sending || resend.running) return;
    const failure = await send(email);
    if (failure) return setNotice(failure);
    setNotice({ tone: "warning", title: "New link sent", message: "Use the newest email; older codes stop working." });
    setCode("");
    setCodeError(null);
    resend.start(RESEND_SECONDS);
  };

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (verifying || code.length !== OTP_LENGTH) return;
    try {
      setVerifying(true);
      setCodeError(null);
      const response = await authService.verifyOTP({ email, otp: code });
      const token = response.data?.doc;
      if (typeof token === "string" && token) return onCodeVerified(token);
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

  return (
    <div className="flex flex-col gap-4">
      <RecoveryIllustration variant="mail" />
      <AuthHeading
        align="center"
        overline="Password recovery"
        title="Check your inbox"
        description={
          <>
            We sent a password reset link to <span className="font-medium text-ky-text">{email}</span>.
          </>
        }
      />

      <AuthAlertSlot alert={codeError ?? notice} />

      {provider && (
        <AuthOutlineButton onClick={() => window.open(provider.url, "_blank", "noopener,noreferrer")}>
          {provider.icon ? (
            <img src={provider.icon} alt="" width={18} height={18} className="size-[18px]" />
          ) : (
            <Mail className="size-[18px] text-ky-text-secondary" aria-hidden />
          )}
          Open {provider.name}
        </AuthOutlineButton>
      )}

      <AuthOutlineButton onClick={handleResend} disabled={sending || resend.running} aria-live="polite">
        {sending ? "Sending…" : resend.running ? `Resend reset link in ${resend.label}` : "Resend reset link"}
      </AuthOutlineButton>

      {showCode ? (
        <form onSubmit={handleVerify} noValidate className="flex flex-col gap-4">
          <p className="text-center text-sm leading-5 text-ky-text-secondary">Enter the six-digit code from the email.</p>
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
            Continue
          </AuthPrimaryButton>
        </form>
      ) : (
        <AuthLinkButton onClick={() => setShowCode(true)}>Have a code? Enter it instead</AuthLinkButton>
      )}

      <div className="flex flex-col items-center gap-2">
        <AuthLinkButton onClick={onChangeEmail} className="w-auto text-ky-text-secondary">
          Use a different email
        </AuthLinkButton>
        <AuthTextLink to="/login">Back to sign in</AuthTextLink>
      </div>
    </div>
  );
};
