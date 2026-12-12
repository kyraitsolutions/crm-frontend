import type { ApiError } from "@/types";

// Turns API errors into the alert shown above a form. One place for all auth wording.
// Codes come from crm-backend (see its README "Auth contract").

export type TAlertTone = "danger" | "warning";
export type TAuthAlert = { tone: TAlertTone; title: string; message?: string };

type TApiErr = Partial<ApiError> | undefined;

/** Connection / rate-limit / server errors, worded the same on every auth screen. */
export const networkOrServerAlert = (error: TApiErr): TAuthAlert | null => {
  const status = error?.status;
  if (status === 0) return { tone: "danger", title: "Can't reach Kyra", message: "Check your connection and try again." };
  if (status === 429) return { tone: "danger", title: "Too many attempts", message: error?.message || "Wait a few minutes, then try again." };
  if (status && status >= 500) return { tone: "danger", title: "Something went wrong", message: "Please try again in a moment." };
  return null;
};

// ── Password sign-in ─────────────────────────────────────────────────────────
export type TSignInError = TAuthAlert & { kind: "wrong" | "locked" | "unverified" | "other" };

export const toSignInError = (error: TApiErr): TSignInError => {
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

// ── Sign-in code (OTP) ───────────────────────────────────────────────────────
export type TCodeError = TAuthAlert & { kind: "invalid" | "expired" | "other" };

export const toCodeError = (error: TApiErr): TCodeError => {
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

export const toSendCodeAlert = (error: TApiErr): TAuthAlert =>
  networkOrServerAlert(error) ?? {
    tone: "danger",
    title: "Couldn't send the code",
    message: error?.message || "Please try again.",
  };

// ── Registration ─────────────────────────────────────────────────────────────
export type TRegisterAlert = TAuthAlert & { kind: "exists" | "other" };

export const toRegisterAlert = (error: TApiErr): TRegisterAlert => {
  const generic = networkOrServerAlert(error);
  if (generic) return { kind: "other", ...generic };
  if (error?.status === 409 || error?.code === "EMAIL_ALREADY_REGISTERED")
    return { kind: "exists", tone: "warning", title: "You already have an account", message: "Sign in with this email instead." };
  return { kind: "other", tone: "danger", title: "Couldn't create your account", message: error?.message || "Please try again." };
};

// ── Password recovery ────────────────────────────────────────────────────────
export type TResetLinkError = TAuthAlert & { kind: "expired" | "used" | "invalid" | "other" };

/** Reset link / reset token problems (check or submit). */
export const toResetLinkError = (error: TApiErr): TResetLinkError => {
  const generic = networkOrServerAlert(error);
  if (generic) return { kind: "other", ...generic };
  if (error?.code === "RESET_LINK_EXPIRED")
    return { kind: "expired", tone: "warning", title: "This link has expired", message: "Reset links work for 30 minutes. Request a new one." };
  if (error?.code === "RESET_LINK_USED")
    return { kind: "used", tone: "warning", title: "This link was already used", message: "Request a new link if you still need to reset your password." };
  if (error?.status === 400 || error?.status === 401)
    return { kind: "invalid", tone: "danger", title: "This link isn't valid", message: "Copy the whole link from the email, or request a new one." };
  return { kind: "other", tone: "danger", title: "Couldn't open the reset link", message: error?.message || "Please try again." };
};

export const toResetSendAlert = (error: TApiErr): TAuthAlert =>
  networkOrServerAlert(error) ?? {
    tone: "danger",
    title: "Couldn't send the reset email",
    message: error?.message || "Please try again.",
  };
