import { ArrowLeft, Loader2 } from "lucide-react";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { Link } from "react-router-dom";

import googleMark from "@/assets/auth/google.svg";
import { cn } from "@/lib/utils";

const focusRing = "focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ky-ring";

type TPrimaryProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  loading?: boolean;
  loadingText?: string;
  /** Figma disabled look (sunken fill, grey text), e.g. account locked. */
  blocked?: boolean;
};

/** Primary 40px button with a spinner while loading. */
export const AuthPrimaryButton = ({ loading, loadingText, blocked, children, className, disabled, ...props }: TPrimaryProps) => (
  <button
    {...props}
    disabled={disabled || loading || blocked}
    aria-busy={loading || undefined}
    className={cn(
      "flex h-10 w-full items-center justify-center gap-2 rounded-[10px] px-2.5 text-sm font-medium leading-5 transition-colors",
      focusRing,
      blocked
        ? "cursor-not-allowed bg-ky-bg-surface-sunken text-ky-text-disabled"
        : "bg-ky-primary text-ky-primary-foreground hover:bg-ky-primary-hover active:bg-ky-primary-pressed disabled:cursor-not-allowed",
      className,
    )}
  >
    {loading && <Loader2 className="size-4 animate-spin" aria-hidden />}
    {loading ? loadingText ?? children : children}
  </button>
);

/** Centered pink text action ("Sign in with OTP instead", "Resend code", …). */
export const AuthLinkButton = ({ className, ...props }: ButtonHTMLAttributes<HTMLButtonElement>) => (
  <button
    type="button"
    {...props}
    className={cn(
      "w-full rounded-ky-sm text-center text-sm font-medium leading-5 text-ky-primary-hover hover:underline disabled:cursor-not-allowed disabled:opacity-60",
      focusRing,
      className,
    )}
  />
);

/** Pink router link ("Forgot password?", "New to Kyra? Create account"). */
export const AuthTextLink = ({ to, children, className }: { to: string; children: ReactNode; className?: string }) => (
  <Link to={to} className={cn("rounded-ky-sm text-sm font-medium leading-5 text-ky-primary-hover hover:underline", focusRing, className)}>
    {children}
  </Link>
);

/** "← Back to sign in" at the top of a form. */
export const AuthBackLink = ({ to, children }: { to: string; children: ReactNode }) => (
  <Link
    to={to}
    className={cn(
      "group -ml-1 flex w-fit items-center gap-1.5 rounded-ky-sm px-1 py-0.5 text-sm font-medium leading-5 text-ky-text-secondary transition-colors hover:text-ky-text",
      focusRing,
    )}
  >
    <ArrowLeft className="size-4 transition-transform duration-300 group-hover:-translate-x-0.5" aria-hidden />
    {children}
  </Link>
);

/** Outlined 40px button ("Resend reset link", "Open Gmail", Google). */
export const AuthOutlineButton = ({ className, ...props }: ButtonHTMLAttributes<HTMLButtonElement>) => (
  <button
    type="button"
    {...props}
    className={cn(
      "flex h-10 w-full items-center justify-center gap-3 rounded-[10px] border border-ky-border-strong bg-ky-bg-surface px-2.5 text-sm font-medium leading-5 text-ky-text transition-colors hover:bg-ky-bg-surface-sunken disabled:cursor-not-allowed disabled:opacity-60",
      focusRing,
      className,
    )}
  />
);

/** Outlined "Continue with Google" button. */
export const GoogleButton = ({ loading, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { loading?: boolean }) => (
  <AuthOutlineButton {...props}>
    <img src={googleMark} alt="" width={18} height={18} className="size-[18px]" />
    {loading ? "Redirecting to Google…" : "Continue with Google"}
  </AuthOutlineButton>
);

/** Horizontal rule with "or" in the middle. */
export const OrDivider = () => (
  <div className="flex items-center gap-3" aria-hidden>
    <span className="h-px flex-1 bg-ky-border" />
    <span className="text-xs leading-4 text-ky-text-secondary">or</span>
    <span className="h-px flex-1 bg-ky-border" />
  </div>
);
