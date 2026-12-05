import { AnimatePresence, motion, useAnimationControls } from "framer-motion";
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import eyeIcon from "@/assets/auth/eye.svg";
import googleMark from "@/assets/auth/google.svg";
import { COOKIES_STORAGE } from "@/constants";
import { alertSlide, fadeUp, shake, staggerContainer } from "@/lib/motion";
import { AuthService } from "@/services";
import type { ApiError } from "@/types";
import { CookieUtils } from "@/utils/cookie-storage.utils";
import {
  AuthAlert,
  AuthField,
  AuthHeading,
  AuthLinkButton,
  AuthPrimaryButton,
  KyraCheckbox,
  KyraRadioGroup,
  OtpCodeInput,
} from "../components/auth-form-parts";
import { AuthLayout } from "../components/auth-layout";

// ─── Login contract (do not change without updating the backend) ──────────────
// Password: POST /api/auth/login { email, password }
// OTP:      POST /api/auth/login-otp/request { email } → POST /api/auth/login-otp/verify { email, otp }
// Both reply with the token at response.data.doc.token (ApiService unwraps the envelope).
// The token goes in the COOKIES_STORAGE.auth_token cookie, then navigate("/").
// Google: full-page redirect to {VITE_API_URL}/api/auth/google → /auth/callback
//
// Figma: "N1 · Authentication · Light", frames 01–10 (default, filled, password
// visible, loading, wrong password, account locked, email not verified, OTP, code,
// invalid code, expired code).
// ──────────────────────────────────────────────────────────────────────────────

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const OTP_LENGTH = 6;
const RESEND_SECONDS = 30;
// Cookie lifetime: "Remember me" keeps the session longer; unchecked keeps today's 7 days.
const REMEMBER_DAYS = 30;
const DEFAULT_DAYS = 7;

type TStep = "password" | "otp-request" | "otp-code";
type TOtpChannel = "email" | "phone";
type TFieldErrors = { email?: string; password?: string };
type TAlert = { tone: "danger" | "warning"; title: string; message?: string };
type TSignInError = TAlert & { kind: "wrong" | "locked" | "unverified" | "other" };
type TCodeError = TAlert & { kind: "invalid" | "expired" | "other" };

const networkOrServerAlert = (error: Partial<ApiError> | undefined): TAlert | null => {
  const status = error?.status;
  if (status === 0) return { tone: "danger", title: "Can't reach Kyra", message: "Check your connection and try again." };
  if (status === 429) return { tone: "danger", title: "Too many attempts", message: "Wait a few minutes, then try again." };
  if (status && status >= 500) return { tone: "danger", title: "Something went wrong", message: "Please try again in a moment." };
  return null;
};

const toSignInError = (error: Partial<ApiError> | undefined): TSignInError => {
  const generic = networkOrServerAlert(error);
  if (generic) return { kind: "other", ...generic };
  if (error?.status === 423 || error?.code === "ACCOUNT_LOCKED")
    return { kind: "locked", tone: "danger", title: "Account locked", message: "Reset your password to regain access." };
  if (error?.code === "EMAIL_NOT_VERIFIED")
    return { kind: "unverified", tone: "warning", title: "Email not verified", message: "Verify your email before signing in." };
  if (error?.status === 400 || error?.status === 401 || error?.status === 404)
    return { kind: "wrong", tone: "danger", title: "Wrong password", message: "Check your password and try again." };
  return { kind: "other", tone: "danger", title: "Couldn't sign you in", message: error?.message || "Please try again." };
};

const toCodeError = (error: Partial<ApiError> | undefined): TCodeError => {
  const generic = networkOrServerAlert(error);
  if (generic) return { kind: "other", ...generic };
  if (error?.code === "OTP_EXPIRED")
    return { kind: "expired", tone: "warning", title: "Code expired", message: "Request a new code to continue." };
  if (error?.code === "OTP_TOO_MANY_ATTEMPTS")
    return { kind: "expired", tone: "warning", title: "Too many attempts", message: "Request a new code to continue." };
  if (error?.status === 400 || error?.status === 401)
    return { kind: "invalid", tone: "danger", title: "Invalid code", message: "Check the code and try again." };
  return { kind: "other", tone: "danger", title: "Couldn't verify the code", message: error?.message || "Please try again." };
};

const AlertSlot = ({ alert }: { alert: TAlert | null }) => (
  <AnimatePresence initial={false}>
    {alert && (
      <motion.div key={alert.title} variants={alertSlide} initial="hidden" animate="visible" exit="exit" className="overflow-hidden">
        <AuthAlert tone={alert.tone} title={alert.title}>
          {alert.message}
        </AuthAlert>
      </motion.div>
    )}
  </AnimatePresence>
);

export function LoginPage() {
  const navigate = useNavigate();
  const authService = new AuthService();
  const shakeControls = useAnimationControls();

  const [step, setStep] = useState<TStep>("password");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<TFieldErrors>({});
  const [signInError, setSignInError] = useState<TSignInError | null>(null);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  const [otpChannel, setOtpChannel] = useState<TOtpChannel>("email");
  const [phone, setPhone] = useState("");
  const [requestAlert, setRequestAlert] = useState<TAlert | null>(null);
  const [code, setCode] = useState("");
  const [codeError, setCodeError] = useState<TCodeError | null>(null);
  const [resendIn, setResendIn] = useState(0);

  useEffect(() => {
    if (resendIn <= 0) return;
    const id = setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => clearTimeout(id);
  }, [resendIn]);

  // Trim only: the backend matches email exactly, so changing case could lock users out.
  const trimmedEmail = email.trim();

  const validateEmail = (value: string) => {
    if (!value) return "Enter your email address.";
    if (!EMAIL_PATTERN.test(value)) return "Enter a valid email, like name@company.com.";
    return undefined;
  };

  const finishSignIn = (token: string) => {
    CookieUtils.setItem(COOKIES_STORAGE.auth_token, token, remember ? REMEMBER_DAYS : DEFAULT_DAYS);
    navigate("/", { replace: true });
  };

  const goTo = (next: TStep) => {
    setStep(next);
    setSignInError(null);
    setRequestAlert(null);
    setCodeError(null);
    setFieldErrors({});
  };

  // ── Password sign-in ───────────────────────────────────────────────────────
  const handlePasswordSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;

    const errors: TFieldErrors = {
      email: validateEmail(trimmedEmail),
      password: password ? undefined : "Enter your password.",
    };
    setFieldErrors(errors);
    if (errors.email || errors.password) {
      shakeControls.start("shake");
      return;
    }

    try {
      setLoading(true);
      setSignInError(null);
      const response = await authService.login({ email: trimmedEmail, password });
      const token = response.data?.doc?.token;
      if (response.status === 200 && token) return finishSignIn(token);
      setSignInError(toSignInError({ message: response.message }));
    } catch (err) {
      console.error("Login error:", err);
      setSignInError(toSignInError(err as ApiError));
      shakeControls.start("shake");
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = () => {
    setGoogleLoading(true);
    CookieUtils.clear();
    window.location.href = `${import.meta.env.VITE_API_URL}/api/auth/google`;
  };

  // ── OTP sign-in ────────────────────────────────────────────────────────────
  const sendCode = async () => {
    try {
      setLoading(true);
      setRequestAlert(null);
      await authService.requestLoginOtp(trimmedEmail);
      return true;
    } catch (err) {
      const alert = networkOrServerAlert(err as ApiError) ?? {
        tone: "danger" as const,
        title: "Couldn't send the code",
        message: (err as ApiError)?.message || "Please try again.",
      };
      setRequestAlert(alert);
      return false;
    } finally {
      setLoading(false);
    }
  };

  const handleRequestCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;

    if (otpChannel === "phone") {
      setRequestAlert({
        tone: "warning",
        title: "SMS codes aren't available yet",
        message: "Choose Email to get your sign-in code.",
      });
      return;
    }

    const emailError = validateEmail(trimmedEmail);
    setFieldErrors({ email: emailError });
    if (emailError) {
      shakeControls.start("shake");
      return;
    }

    if (await sendCode()) {
      setCode("");
      setCodeError(null);
      setResendIn(RESEND_SECONDS);
      setStep("otp-code");
    }
  };

  const handleVerifyCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading || code.length !== OTP_LENGTH) return;

    try {
      setLoading(true);
      setCodeError(null);
      const response = await authService.verifyLoginOtp({ email: trimmedEmail, otp: code });
      const token = response.data?.doc?.token;
      if (response.status === 200 && token) return finishSignIn(token);
      setCodeError(toCodeError({ message: response.message }));
    } catch (err) {
      const error = toCodeError(err as ApiError);
      setCodeError(error);
      if (error.kind === "expired") setCode("");
      shakeControls.start("shake");
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (loading || resendIn > 0) return;
    if (await sendCode()) {
      setCode("");
      setCodeError(null);
      setResendIn(RESEND_SECONDS);
    }
  };

  const codeExpired = codeError?.kind === "expired";
  const resendLabel = `Resend in ${Math.floor(resendIn / 60)}:${String(resendIn % 60).padStart(2, "0")}`;

  return (
    <AuthLayout>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={step} variants={staggerContainer(0.05)} initial="hidden" animate="visible" exit={{ opacity: 0 }}>
          <motion.div variants={fadeUp}>
            <motion.div variants={shake} initial="idle" animate={shakeControls}>
              {step === "password" && (
                <form onSubmit={handlePasswordSignIn} noValidate className="flex flex-col gap-4">
                  {signInError?.kind === "unverified" && (
                    <AuthAlert tone="warning" title={signInError.title}>
                      {signInError.message}
                    </AuthAlert>
                  )}

                  <AuthHeading title="Sign in to your account" description="Welcome back. Enter your details to continue." />

                  <AlertSlot alert={signInError && signInError.kind !== "unverified" ? signInError : null} />

                  <button
                    type="button"
                    onClick={handleGoogleLogin}
                    disabled={loading || googleLoading}
                    className="flex h-10 w-full items-center justify-center gap-3 rounded-[10px] border border-ky-border-strong bg-ky-bg-surface text-sm font-medium leading-5 text-ky-text transition-colors hover:bg-ky-bg-surface-sunken focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ky-ring disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <img src={googleMark} alt="" width={18} height={18} className="size-[18px]" />
                    {googleLoading ? "Redirecting to Google…" : "Continue with Google"}
                  </button>

                  <div className="flex items-center gap-3" aria-hidden>
                    <span className="h-px flex-1 bg-ky-border" />
                    <span className="text-xs leading-4 text-ky-text-secondary">or</span>
                    <span className="h-px flex-1 bg-ky-border" />
                  </div>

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
                      setEmail(e.target.value);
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
                    trailing={
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? "Hide password" : "Show password"}
                        aria-pressed={showPassword}
                        className="flex shrink-0 items-center gap-[5px] rounded-ky-sm text-xs leading-4 text-ky-primary-hover focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ky-ring"
                      >
                        <img src={eyeIcon} alt="" width={18} height={18} className="size-[18px]" />
                        {showPassword ? "Hide" : "Show"}
                      </button>
                    }
                  />

                  <div className="flex items-center justify-between">
                    <KyraCheckbox id="remember-me" label="Remember me" checked={remember} onCheckedChange={setRemember} />
                    <Link
                      to="/forgot-password"
                      className="rounded-ky-sm text-sm font-medium leading-5 text-ky-primary-hover hover:underline focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ky-ring"
                    >
                      Forgot password?
                    </Link>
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

                  <AuthLinkButton onClick={() => goTo("otp-request")}>Sign in with OTP instead</AuthLinkButton>

                  <div className="h-px bg-ky-border" />

                  <Link
                    to="/register"
                    className="rounded-ky-sm text-center text-sm font-medium leading-5 text-ky-primary-hover hover:underline focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ky-ring"
                  >
                    New to Kyra? Create account
                  </Link>
                </form>
              )}

              {step === "otp-request" && (
                <form onSubmit={handleRequestCode} noValidate className="flex flex-col gap-4">
                  <AuthHeading title="Sign in with OTP" description="Choose where to receive a one-time sign-in code." />

                  <AlertSlot alert={requestAlert} />

                  <KyraRadioGroup
                    label="Code delivery method"
                    value={otpChannel}
                    onValueChange={(value) => {
                      setOtpChannel(value);
                      setRequestAlert(null);
                      setFieldErrors({});
                    }}
                    options={[
                      { value: "email", label: "Email" },
                      { value: "phone", label: "Phone" },
                    ]}
                  />

                  {otpChannel === "email" ? (
                    <AuthField
                      id="otp-email"
                      name="email"
                      label="Email"
                      type="email"
                      inputMode="email"
                      autoComplete="username"
                      placeholder="Enter your work email"
                      value={email}
                      error={fieldErrors.email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        setFieldErrors({});
                        setRequestAlert(null);
                      }}
                    />
                  ) : (
                    <AuthField
                      id="otp-phone"
                      name="phone"
                      label="Phone"
                      type="tel"
                      inputMode="tel"
                      autoComplete="tel"
                      placeholder="+91  98765 43210"
                      value={phone}
                      onChange={(e) => {
                        setPhone(e.target.value);
                        setRequestAlert(null);
                      }}
                    />
                  )}

                  <AuthPrimaryButton type="submit" loading={loading} loadingText="Sending code…">
                    Send code
                  </AuthPrimaryButton>

                  <AuthLinkButton onClick={() => goTo("password")}>Back to password sign-in</AuthLinkButton>
                </form>
              )}

              {step === "otp-code" && (
                <form onSubmit={handleVerifyCode} noValidate className="flex flex-col gap-4">
                  <AuthHeading
                    title="Enter your sign-in code"
                    description={`Enter the six-digit code sent to ${trimmedEmail}.`}
                  />

                  <AlertSlot alert={codeError ?? requestAlert} />

                  <OtpCodeInput
                    value={code}
                    length={OTP_LENGTH}
                    invalid={codeError?.kind === "invalid"}
                    disabled={codeExpired}
                    autoFocus
                    onChange={(value) => {
                      setCode(value);
                      if (codeError?.kind === "invalid") setCodeError(null);
                    }}
                  />

                  <AuthPrimaryButton
                    type="submit"
                    loading={loading}
                    loadingText="Verifying…"
                    blocked={codeExpired || code.length !== OTP_LENGTH}
                  >
                    Verify and sign in
                  </AuthPrimaryButton>

                  {resendIn > 0 ? (
                    <p className="text-center text-sm font-medium leading-5 text-ky-text-secondary" aria-live="polite">
                      {resendLabel}
                    </p>
                  ) : (
                    <AuthLinkButton onClick={handleResend} disabled={loading}>
                      Resend code
                    </AuthLinkButton>
                  )}

                  <AuthLinkButton onClick={() => goTo("otp-request")}>Use a different phone or email</AuthLinkButton>
                </form>
              )}
            </motion.div>
          </motion.div>
        </motion.div>
      </AnimatePresence>
    </AuthLayout>
  );
}
