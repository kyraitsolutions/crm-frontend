import { AnimatePresence, motion, useAnimationControls } from "framer-motion";
import { AlertCircle, Loader2 } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { COOKIES_STORAGE } from "@/constants";
import { alertSlide, fadeUp, shake, staggerContainer } from "@/lib/motion";
import { AuthService } from "@/services";
import type { ApiError } from "@/types";
import { CookieUtils } from "@/utils/cookie-storage.utils";
import { AuthLayout, KyraLogo } from "../components/auth-layout";
import { PasswordInput } from "../components/password-input";

// ─── Login contract (do not change without updating the backend) ──────────────
// POST /api/auth/login { email, password }
//   → ApiService maps the body to { status: responseStatusCode, data: result }
//   → token at response.data.doc.token
//   → saved in the COOKIES_STORAGE.auth_token cookie, then navigate("/")
// Google: full-page redirect to {VITE_API_URL}/api/auth/google → /auth/callback
// ──────────────────────────────────────────────────────────────────────────────

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type FieldErrors = { email?: string; password?: string };

const fieldClass =
  "h-10 border-ky-border bg-ky-bg-surface text-ky-text placeholder:text-ky-text-disabled focus-visible:border-ky-primary focus-visible:ring-ky-ring aria-invalid:border-ky-danger aria-invalid:ring-ky-danger/20";

const getLoginErrorMessage = (error: Partial<ApiError> | undefined): string => {
  const status = error?.status;
  if (status === 0) return "We couldn't reach the server. Check your connection and try again.";
  if (status === 400 || status === 401 || status === 404)
    return "That email and password don't match. Try again or reset your password.";
  if (status === 429) return "Too many attempts. Wait a minute, then try again.";
  if (status && status >= 500) return "Something went wrong on our side. Please try again in a moment.";
  return error?.message || "We couldn't sign you in. Please try again.";
};

const GoogleIcon = () => (
  <svg viewBox="0 0 24 24" className="size-4" aria-hidden>
    <path fill="#4285F4" d="M23.52 12.27c0-.85-.08-1.67-.22-2.45H12v4.64h6.46a5.52 5.52 0 0 1-2.4 3.62v3h3.88c2.27-2.09 3.58-5.17 3.58-8.81z" />
    <path fill="#34A853" d="M12 24c3.24 0 5.96-1.07 7.94-2.91l-3.88-3.01c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.71-4.95H1.28v3.11A12 12 0 0 0 12 24z" />
    <path fill="#FBBC05" d="M5.29 14.28A7.2 7.2 0 0 1 4.91 12c0-.79.14-1.56.38-2.28V6.61H1.28A12 12 0 0 0 0 12c0 1.94.46 3.77 1.28 5.39l4.01-3.11z" />
    <path fill="#EA4335" d="M12 4.77c1.76 0 3.34.61 4.59 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.61l4.01 3.11C6.23 6.88 8.88 4.77 12 4.77z" />
  </svg>
);

export function LoginPage() {
  const navigate = useNavigate();
  const authService = new AuthService();
  const formControls = useAnimationControls();

  const [formData, setFormData] = useState({ email: "", password: "" });
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  const updateField = (field: keyof typeof formData, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (fieldErrors[field]) setFieldErrors((prev) => ({ ...prev, [field]: undefined }));
    if (error) setError("");
  };

  const validate = (email: string, password: string): FieldErrors => {
    const errors: FieldErrors = {};
    if (!email) errors.email = "Enter your email address.";
    else if (!EMAIL_PATTERN.test(email)) errors.email = "Enter a valid email, like name@company.com.";
    if (!password) errors.password = "Enter your password.";
    return errors;
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;

    // Trim only: the backend matches email exactly, so changing case could lock users out.
    const email = formData.email.trim();
    const password = formData.password;

    const errors = validate(email, password);
    setFieldErrors(errors);
    if (errors.email || errors.password) {
      formControls.start("shake");
      return;
    }

    try {
      setLoading(true);
      setError("");

      const response = await authService.login({ email, password });
      const token = response.data?.doc?.token;

      if (response.status === 200 && token) {
        CookieUtils.setItem(COOKIES_STORAGE.auth_token, token);
        navigate("/", { replace: true });
        return;
      }

      setError(getLoginErrorMessage({ message: response.message }));
      formControls.start("shake");
    } catch (err) {
      console.error("Login error:", err);
      setError(getLoginErrorMessage(err as ApiError));
      formControls.start("shake");
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = () => {
    setGoogleLoading(true);
    CookieUtils.clear();
    window.location.href = `${import.meta.env.VITE_API_URL}/api/auth/google`;
  };

  return (
    <AuthLayout
      eyebrow="WhatsApp-first CRM"
      headline="Every lead and conversation, in one calm workspace."
      description="Reply on WhatsApp, track leads and run campaigns with your team, without switching tabs."
    >
      <motion.div variants={staggerContainer(0.06)} initial="hidden" animate="visible">
        <motion.div variants={fadeUp} className="mb-8 lg:hidden">
          <KyraLogo />
        </motion.div>

        <motion.div variants={fadeUp}>
          <h1 className="font-ky-heading text-2xl font-semibold leading-8 text-ky-text">Welcome back</h1>
          <p className="mt-1 text-sm text-ky-text-secondary">Sign in to continue to your dashboard.</p>
        </motion.div>

        <AnimatePresence initial={false}>
          {error && (
            <motion.div
              key="login-error"
              variants={alertSlide}
              initial="hidden"
              animate="visible"
              exit="exit"
              className="overflow-hidden"
            >
              <div
                role="alert"
                className="mt-6 flex items-start gap-2 rounded-ky-md border border-ky-danger/30 bg-ky-danger-bg px-3 py-2.5 text-sm text-ky-danger"
              >
                <AlertCircle className="mt-0.5 size-4 shrink-0" />
                <span>{error}</span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Fields fade in with the parent; the inner form only shakes on a rejected submit. */}
        <motion.div variants={fadeUp}>
        <motion.form
          variants={shake}
          initial="idle"
          animate={formControls}
          onSubmit={handleLogin}
          noValidate
          className="mt-6 space-y-4"
        >
          <div className="grid gap-1.5">
            <Label htmlFor="email" className="text-sm font-medium text-ky-text">
              Email
            </Label>
            <Input
              id="email"
              name="email"
              type="email"
              inputMode="email"
              autoComplete="username"
              value={formData.email}
              onChange={(e) => updateField("email", e.target.value)}
              placeholder="you@company.com"
              aria-invalid={!!fieldErrors.email}
              aria-describedby={fieldErrors.email ? "email-error" : undefined}
              className={fieldClass}
            />
            {fieldErrors.email && (
              <p id="email-error" className="text-xs text-ky-danger">
                {fieldErrors.email}
              </p>
            )}
          </div>

          <div className="grid gap-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="password" className="text-sm font-medium text-ky-text">
                Password
              </Label>
              <Link
                to="/forgot-password"
                className="rounded-ky-sm text-sm font-medium text-ky-primary-text hover:underline focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ky-ring"
              >
                Forgot password?
              </Link>
            </div>
            <PasswordInput
              id="password"
              name="password"
              autoComplete="current-password"
              value={formData.password}
              onChange={(e) => updateField("password", e.target.value)}
              placeholder="Enter your password"
              aria-invalid={!!fieldErrors.password}
              aria-describedby={fieldErrors.password ? "password-error" : undefined}
              className={fieldClass}
            />
            {fieldErrors.password && (
              <p id="password-error" className="text-xs text-ky-danger">
                {fieldErrors.password}
              </p>
            )}
          </div>

          <div>
            <Button
              type="submit"
              disabled={loading || googleLoading}
              className="mt-2 h-10 w-full rounded-ky-md bg-ky-primary text-ky-primary-foreground hover:bg-ky-primary-hover active:bg-ky-primary-pressed focus-visible:ring-ky-ring"
            >
              {loading && <Loader2 className="animate-spin" />}
              {loading ? "Signing in…" : "Sign in"}
            </Button>
          </div>
        </motion.form>
        </motion.div>

        <motion.div variants={fadeUp} className="my-6 flex items-center gap-3">
          <span className="h-px flex-1 bg-ky-border" />
          <span className="text-xs text-ky-text-secondary">or</span>
          <span className="h-px flex-1 bg-ky-border" />
        </motion.div>

        <motion.div variants={fadeUp}>
          <Button
            type="button"
            variant="outline"
            onClick={handleGoogleLogin}
            disabled={loading || googleLoading}
            className="h-10 w-full rounded-ky-md border-ky-border bg-ky-bg-surface text-ky-text hover:bg-ky-bg-surface-sunken hover:text-ky-text focus-visible:ring-ky-ring"
          >
            {googleLoading ? <Loader2 className="animate-spin" /> : <GoogleIcon />}
            Continue with Google
          </Button>
        </motion.div>

        <motion.p variants={fadeUp} className="mt-8 text-center text-sm text-ky-text-secondary">
          Don't have an account?{" "}
          <Link to="/register" className="font-medium text-ky-primary-text hover:underline">
            Sign up
          </Link>
        </motion.p>
      </motion.div>
    </AuthLayout>
  );
}
