import { useState } from "react";

import { KyraPhoneField, KyraRadioGroup } from "@/components/kyra";
import { useSendLoginCode } from "../../hooks/use-send-login-code";
import type { TAuthAlert } from "../../utils/auth-errors";
import { validateEmail } from "../../utils/auth-validation";
import { validatePhone } from "@/utils/phone.utils";
import { AuthAlertSlot } from "../form/auth-alert";
import { AuthLinkButton, AuthPrimaryButton } from "../form/auth-buttons";
import { AuthField } from "../form/auth-field";
import { AuthHeading } from "../form/auth-heading";

// Figma 07: choose where to receive the sign-in code. Email works today; SMS needs
// phone numbers + an SMS provider on the backend, so Phone explains that instead.

type TChannel = "email" | "phone";

type TProps = {
  email: string;
  onEmailChange: (email: string) => void;
  onCodeSent: () => void;
  onBack: () => void;
  onReject: () => void;
};

export const OtpRequestStep = ({ email, onEmailChange, onCodeSent, onBack, onReject }: TProps) => {
  const { send, sending } = useSendLoginCode();
  const [channel, setChannel] = useState<TChannel>("email");
  const [phone, setPhone] = useState("");
  const [phoneError, setPhoneError] = useState<string>();
  const [emailError, setEmailError] = useState<string>();
  const [alert, setAlert] = useState<TAuthAlert | null>(null);

  const trimmedEmail = email.trim();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (sending) return;

    if (channel === "phone") {
      const problem = validatePhone(phone, { required: true });
      setPhoneError(problem);
      if (problem) return onReject();
      setAlert({ tone: "warning", title: "SMS codes aren't available yet", message: "Choose Email to get your sign-in code." });
      return;
    }

    const error = validateEmail(trimmedEmail);
    setEmailError(error);
    if (error) return onReject();

    const failure = await send(trimmedEmail);
    if (failure) return setAlert(failure);
    onCodeSent();
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
      <AuthHeading title="Sign in with OTP" description="Choose where to receive a one-time sign-in code." />

      <AuthAlertSlot alert={alert} />

      <KyraRadioGroup
        label="Code delivery method"
        value={channel}
        onValueChange={(value) => {
          setChannel(value);
          setAlert(null);
          setEmailError(undefined);
          setPhoneError(undefined);
        }}
        options={[
          { value: "email", label: "Email" },
          { value: "phone", label: "Phone" },
        ]}
      />

      {channel === "email" ? (
        <AuthField
          id="otp-email"
          name="email"
          label="Email"
          type="email"
          inputMode="email"
          autoComplete="username"
          placeholder="Enter your work email"
          value={email}
          error={emailError}
          onChange={(e) => {
            onEmailChange(e.target.value);
            setEmailError(undefined);
            setAlert(null);
          }}
        />
      ) : (
        <KyraPhoneField
          id="otp-phone"
          label="Phone"
          placeholder="98765 43210"
          value={phone}
          error={phoneError}
          onChange={(next) => {
            setPhone(next);
            setPhoneError(undefined);
            setAlert(null);
          }}
        />
      )}

      <AuthPrimaryButton type="submit" loading={sending} loadingText="Sending code…">
        Send code
      </AuthPrimaryButton>

      <AuthLinkButton onClick={onBack}>Back to password sign-in</AuthLinkButton>
    </form>
  );
};
