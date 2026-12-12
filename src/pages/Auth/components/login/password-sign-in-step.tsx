import { useState } from "react";

import { KyraCheckbox } from "@/components/kyra";
import { AuthService } from "@/services";
import type { ApiError } from "@/types";
import { toSignInError, type TSignInError } from "../../utils/auth-errors";
import { startGoogleSignIn } from "../../utils/auth-session";
import { validateEmail } from "../../utils/auth-validation";
import { AuthAlert, AuthAlertSlot } from "../form/auth-alert";
import { AuthLinkButton, AuthPrimaryButton, AuthTextLink, GoogleButton, OrDivider } from "../form/auth-buttons";
import { AuthField, PasswordToggle } from "../form/auth-field";
import { AuthHeading } from "../form/auth-heading";

// Figma 01–06: default, filled, password visible, loading, wrong password, locked, unverified.
// Contract: POST /api/auth/login { email, password } → result.doc.token.

const authService = new AuthService();

type TFieldErrors = { email?: string; password?: string };

type TProps = {
  email: string;
  onEmailChange: (email: string) => void;
  remember: boolean;
  onRememberChange: (remember: boolean) => void;
  onSignedIn: (token: string) => void;
  onUseOtp: () => void;
  onReject: () => void;
};

export const PasswordSignInStep = ({ email, onEmailChange, remember, onRememberChange, onSignedIn, onUseOtp, onReject }: TProps) => {
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<TFieldErrors>({});
  const [signInError, setSignInError] = useState<TSignInError | null>(null);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  // Trim only, keep case: existing accounts may have been stored with capitals.
  const trimmedEmail = email.trim();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;

    const errors: TFieldErrors = {
      email: validateEmail(trimmedEmail),
      password: password ? undefined : "Enter your password.",
    };
    setFieldErrors(errors);
    if (errors.email || errors.password) return onReject();

    try {
      setLoading(true);
      setSignInError(null);
      const response = await authService.login({ email: trimmedEmail, password });
      const token = response.data?.doc?.token;
      if (response.status === 200 && token) return onSignedIn(token);
      setSignInError(toSignInError({ message: response.message }));
    } catch (err) {
      setSignInError(toSignInError(err as ApiError));
      onReject();
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = () => {
    setGoogleLoading(true);
    startGoogleSignIn();
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
      {signInError?.kind === "unverified" && (
        <AuthAlert tone="warning" title={signInError.title}>
          {signInError.message}
        </AuthAlert>
      )}

      <AuthHeading title="Sign in to your account" description="Welcome back. Enter your details to continue." />

      <AuthAlertSlot alert={signInError && signInError.kind !== "unverified" ? signInError : null} />

      <GoogleButton onClick={handleGoogle} disabled={loading || googleLoading} loading={googleLoading} />
      <OrDivider />

      <AuthField
        id="email"
        name="email"
        label="Email"
        type="email"
        inputMode="email"
        autoComplete="username"
        placeholder="Enter your work email"
        value={email}
        error={fieldErrors.email}
        onChange={(e) => {
          onEmailChange(e.target.value);
          setFieldErrors((f) => ({ ...f, email: undefined }));
          setSignInError(null);
        }}
      />

      <AuthField
        id="password"
        name="password"
        label="Password"
        type={showPassword ? "text" : "password"}
        autoComplete="current-password"
        placeholder="Enter your password"
        value={password}
        error={fieldErrors.password}
        aria-invalid={!!fieldErrors.password || signInError?.kind === "wrong" || undefined}
        onChange={(e) => {
          setPassword(e.target.value);
          setFieldErrors((f) => ({ ...f, password: undefined }));
          setSignInError(null);
        }}
        trailing={<PasswordToggle shown={showPassword} onToggle={() => setShowPassword((v) => !v)} />}
      />

      <div className="flex items-center justify-between">
        <KyraCheckbox id="remember-me" label="Remember me" checked={remember} onCheckedChange={onRememberChange} />
        <AuthTextLink to="/forgot-password">Forgot password?</AuthTextLink>
      </div>

      <AuthPrimaryButton
        type="submit"
        loading={loading}
        loadingText="Signing in…"
        blocked={signInError?.kind === "locked"}
        disabled={googleLoading}
      >
        Sign in
      </AuthPrimaryButton>

      <AuthLinkButton onClick={onUseOtp}>Sign in with OTP instead</AuthLinkButton>

      <div className="h-px bg-ky-border" />

      <AuthTextLink to="/register" className="text-center">
        New to Kyra? Create account
      </AuthTextLink>
    </form>
  );
};
