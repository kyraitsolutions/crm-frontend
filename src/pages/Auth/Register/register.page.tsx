import { AnimatePresence, motion, useAnimationControls } from "framer-motion";
import { ArrowLeft, Check } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import eyeIcon from "@/assets/auth/eye.svg";
import googleMark from "@/assets/auth/google.svg";
import { COOKIES_STORAGE } from "@/constants";
import { fadeUp, shake, staggerContainer } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { AuthService } from "@/services";
import type { ApiError } from "@/types";
import { CookieUtils } from "@/utils/cookie-storage.utils";
import {
  AuthAlertSlot,
  AuthField,
  AuthHeading,
  AuthPrimaryButton,
  KyraCheckbox,
  networkOrServerAlert,
  type TAuthAlert,
} from "../components/auth-form-parts";
import { AuthLayout } from "../components/auth-layout";
import { AccountCardPreview } from "./components/account-card-preview";

// ─── Register contract ────────────────────────────────────────────────────────
// POST /api/auth/register { firstName, lastName, email, phone?, password }
// 201 → token at response.data.doc.token → auth cookie → "/" (onboarding picks up from there).
// 400 INVALID_EMAIL | FIRST_NAME_REQUIRED | WEAK_PASSWORD | INVALID_PHONE
// 409 EMAIL_ALREADY_REGISTERED · 429 REGISTER_RATE_LIMITED
// The password rules below are the same ones the backend enforces.
//
// Figma: "N1 · Authentication · Light" → "11 · Create account" (7:124).
// ──────────────────────────────────────────────────────────────────────────────

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_PATTERN = /^\+?\d{7,15}$/;

const PASSWORD_RULES = [
  { id: "length", label: "At least 8 characters", test: (p: string) => p.length >= 8 },
  { id: "case", label: "Uppercase and lowercase letters", test: (p: string) => /[a-z]/.test(p) && /[A-Z]/.test(p) },
  { id: "symbol", label: "A number and a special character", test: (p: string) => /\d/.test(p) && /[^A-Za-z0-9]/.test(p) },
] as const;

const STRENGTH = [
  { label: "Too weak", tone: "bg-ky-danger", text: "text-ky-danger" },
  { label: "Weak", tone: "bg-ky-danger", text: "text-ky-danger" },
  { label: "Fair", tone: "bg-ky-warning", text: "text-ky-warning" },
  { label: "Good", tone: "bg-ky-success", text: "text-ky-success" },
  { label: "Strong", tone: "bg-ky-success", text: "text-ky-success" },
] as const;

/** 0–4: one point per rule met, plus one for 12+ characters once all rules pass. */
const passwordScore = (password: string) => {
  if (!password) return 0;
  const met = PASSWORD_RULES.filter((rule) => rule.test(password)).length;
  return met === PASSWORD_RULES.length && password.length >= 12 ? 4 : met;
};

type TField = "firstName" | "lastName" | "email" | "phone" | "password" | "confirmPassword" | "terms";
type TFieldErrors = Partial<Record<TField, string>>;
type TRegisterAlert = TAuthAlert & { kind: "exists" | "other" };

const toRegisterAlert = (error: Partial<ApiError> | undefined): TRegisterAlert => {
  const generic = networkOrServerAlert(error);
  if (generic) return { kind: "other", ...generic };
  if (error?.status === 409 || error?.code === "EMAIL_ALREADY_REGISTERED")
    return { kind: "exists", tone: "warning", title: "You already have an account", message: "Sign in with this email instead." };
  return { kind: "other", tone: "danger", title: "Couldn't create your account", message: error?.message || "Please try again." };
};

const PasswordToggle = ({ shown, onToggle }: { shown: boolean; onToggle: () => void }) => (
  <button
    type="button"
    onClick={onToggle}
    aria-label={shown ? "Hide password" : "Show password"}
    aria-pressed={shown}
    className="flex shrink-0 items-center gap-[5px] rounded-ky-sm text-xs leading-4 text-ky-primary-hover focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ky-ring"
  >
    <img src={eyeIcon} alt="" width={18} height={18} className="size-[18px]" />
    {shown ? "Hide" : "Show"}
  </button>
);

const PasswordStrength = ({ password }: { password: string }) => {
  const score = passwordScore(password);
  const strength = STRENGTH[score];
  return (
    <div className="flex flex-col gap-2.5" aria-live="polite">
      <div className="flex items-center justify-between text-xs leading-4">
        <span className="text-ky-text-secondary">Password strength</span>
        {password && <span className={cn("font-medium", strength.text)}>{strength.label}</span>}
      </div>
      <div className="grid grid-cols-4 gap-1.5" aria-hidden>
        {[1, 2, 3, 4].map((bar) => (
          <span key={bar} className="h-1 overflow-hidden rounded-full bg-ky-bg-surface-sunken">
            <span
              className={cn(
                "block h-full origin-left rounded-full transition-transform duration-300 ease-out",
                strength.tone,
                score >= bar ? "scale-x-100" : "scale-x-0",
              )}
            />
          </span>
        ))}
      </div>
      <ul className="flex flex-col gap-1.5">
        {PASSWORD_RULES.map((rule) => {
          const met = rule.test(password);
          return (
            <li
              key={rule.id}
              className={cn(
                "flex items-center gap-2 text-xs leading-4 transition-colors",
                met ? "text-ky-text" : "text-ky-text-secondary",
              )}
            >
              <Check
                aria-hidden
                strokeWidth={2.5}
                className={cn("size-3.5 transition-colors", met ? "text-ky-success" : "text-ky-border-strong")}
              />
              <span>
                {rule.label}
                <span className="sr-only">{met ? " (done)" : " (not yet)"}</span>
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
};

export function Register() {
  const navigate = useNavigate();
  const authService = new AuthService();
  const shakeControls = useAnimationControls();

  const [form, setForm] = useState({
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    password: "",
    confirmPassword: "",
  });
  const [agreed, setAgreed] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [errors, setErrors] = useState<TFieldErrors>({});
  const [alert, setAlert] = useState<TRegisterAlert | null>(null);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  const update = (field: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setForm((f) => ({ ...f, [field]: e.target.value }));
    setErrors((errs) => ({ ...errs, [field]: undefined }));
    setAlert(null);
  };

  const validate = (): TFieldErrors => {
    const email = form.email.trim();
    const phone = form.phone.replace(/[^\d+]/g, "");
    return {
      firstName: form.firstName.trim() ? undefined : "Enter your first name.",
      email: !email
        ? "Enter your work email."
        : EMAIL_PATTERN.test(email)
          ? undefined
          : "Enter a valid email, like name@company.com.",
      phone: phone && !PHONE_PATTERN.test(phone) ? "Enter a valid phone number, like +91 98765 43210." : undefined,
      password: PASSWORD_RULES.every((rule) => rule.test(form.password))
        ? undefined
        : "Your password doesn't meet all the rules below.",
      confirmPassword: !form.confirmPassword
        ? "Confirm your password."
        : form.confirmPassword === form.password
          ? undefined
          : "Passwords don't match.",
      terms: agreed ? undefined : "Agree to the Terms and Privacy Policy to continue.",
    };
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;

    const nextErrors = validate();
    setErrors(nextErrors);
    if (Object.values(nextErrors).some(Boolean)) {
      shakeControls.start("shake");
      // Move focus to the first field that needs attention.
      const first = (Object.keys(nextErrors) as TField[]).find((key) => nextErrors[key]);
      document.getElementById(first === "terms" ? "terms" : `register-${first}`)?.focus();
      return;
    }

    try {
      setLoading(true);
      setAlert(null);
      const phone = form.phone.replace(/[^\d+]/g, "");
      const response = await authService.register({
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        email: form.email.trim().toLowerCase(),
        ...(phone ? { phone } : {}),
        password: form.password,
      });
      const token = response.data?.doc?.token;
      if (response.status === 201 && token) {
        CookieUtils.setItem(COOKIES_STORAGE.auth_token, token);
        navigate("/", { replace: true });
        return;
      }
      setAlert(toRegisterAlert({ message: response.message }));
    } catch (err) {
      setAlert(toRegisterAlert(err as ApiError));
      shakeControls.start("shake");
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = () => {
    setGoogleLoading(true);
    CookieUtils.clear();
    window.location.href = `${import.meta.env.VITE_API_URL}/api/auth/google`;
  };

  const trimmedEmail = form.email.trim();
  const draft = {
    firstName: form.firstName,
    lastName: form.lastName,
    email: form.email,
    phone: form.phone,
    strength: passwordScore(form.password),
    emailValid: EMAIL_PATTERN.test(trimmedEmail),
    passwordOk: PASSWORD_RULES.every((rule) => rule.test(form.password)) && form.password === form.confirmPassword,
    agreed,
  };

  return (
    <AuthLayout aside={<AccountCardPreview draft={draft} />}>
      <motion.div variants={staggerContainer(0.08)} initial="hidden" animate="visible">
        <motion.div variants={fadeUp}>
          <motion.div variants={shake} initial="idle" animate={shakeControls}>
            <form onSubmit={handleRegister} noValidate className="flex flex-col gap-4">
              <Link
                to="/login"
                className="group -ml-1 flex w-fit items-center gap-1.5 rounded-ky-sm px-1 py-0.5 text-sm font-medium leading-5 text-ky-text-secondary transition-colors hover:text-ky-text focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ky-ring"
              >
                <ArrowLeft className="size-4 transition-transform duration-300 group-hover:-translate-x-0.5" aria-hidden />
                Back to sign in
              </Link>

              <AuthHeading title="Create your account" description="Set up your Kyra account to get started." />

              <AuthAlertSlot
                alert={alert}
                action={
                  alert?.kind === "exists" ? (
                    <Link
                      to="/login"
                      className="w-fit rounded-ky-sm text-xs font-medium leading-4 text-ky-primary-hover hover:underline focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ky-ring"
                    >
                      Go to sign in
                    </Link>
                  ) : undefined
                }
              />

              <button
                type="button"
                onClick={handleGoogle}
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

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-3">
                <AuthField
                  id="register-firstName"
                  name="given-name"
                  label="First name"
                  autoComplete="given-name"
                  placeholder="Priya"
                  value={form.firstName}
                  error={errors.firstName}
                  onChange={update("firstName")}
                />
                <AuthField
                  id="register-lastName"
                  name="family-name"
                  label="Last name"
                  autoComplete="family-name"
                  placeholder="Sharma"
                  value={form.lastName}
                  error={errors.lastName}
                  onChange={update("lastName")}
                />
              </div>

              <AuthField
                id="register-email"
                name="email"
                label="Work email"
                type="email"
                inputMode="email"
                autoComplete="email"
                placeholder="priya@company.com"
                value={form.email}
                error={errors.email}
                onChange={update("email")}
              />

              <AuthField
                id="register-phone"
                name="tel"
                label="Phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder="+91  98765 43210"
                value={form.phone}
                error={errors.phone}
                onChange={update("phone")}
              />

              <div className="flex flex-col gap-3">
                <AuthField
                  id="register-password"
                  name="new-password"
                  label="Password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  placeholder="Create a password"
                  value={form.password}
                  error={errors.password}
                  onChange={update("password")}
                  trailing={<PasswordToggle shown={showPassword} onToggle={() => setShowPassword((v) => !v)} />}
                />
                <PasswordStrength password={form.password} />
              </div>

              <AuthField
                id="register-confirmPassword"
                name="confirm-password"
                label="Confirm password"
                type={showConfirm ? "text" : "password"}
                autoComplete="new-password"
                placeholder="Re-enter your password"
                value={form.confirmPassword}
                error={errors.confirmPassword}
                onChange={update("confirmPassword")}
                trailing={<PasswordToggle shown={showConfirm} onToggle={() => setShowConfirm((v) => !v)} />}
              />

              <div className="flex flex-col gap-1.5">
                <KyraCheckbox
                  id="terms"
                  checked={agreed}
                  invalid={!!errors.terms}
                  onCheckedChange={(value) => {
                    setAgreed(value);
                    setErrors((errs) => ({ ...errs, terms: undefined }));
                  }}
                  label="I agree to the Terms and Privacy Policy"
                />
                <AnimatePresence initial={false}>
                  {errors.terms && (
                    <motion.p
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      className="text-xs leading-4 text-ky-danger"
                    >
                      {errors.terms}
                    </motion.p>
                  )}
                </AnimatePresence>
              </div>

              <AuthPrimaryButton type="submit" loading={loading} loadingText="Creating account…" disabled={googleLoading}>
                Create account
              </AuthPrimaryButton>

              <Link
                to="/login"
                className="rounded-ky-sm text-center text-sm font-medium leading-5 text-ky-primary-hover hover:underline focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ky-ring"
              >
                Already have an account? Sign in
              </Link>
            </form>
          </motion.div>
        </motion.div>
      </motion.div>
    </AuthLayout>
  );
}
