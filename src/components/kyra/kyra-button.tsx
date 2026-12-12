import { Slot } from "@radix-ui/react-slot";
import { Loader2 } from "lucide-react";
import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react";

import { cn } from "@/lib/utils";

/**
 * Kyra button (design system "Button hierarchy" + "Primary button states").
 *
 *   primary    solid brand: the main action ("New lead"); one per view
 *   secondary  outlined: other actions ("Export CSV")
 *   ghost      text only, grey hover ("Customize")
 *   danger     soft red: destructive entry points ("Delete")
 *   danger-solid  solid red: the final "Yes, delete" in a confirm
 *   link       brand text, underline on hover ("View details")
 *
 * Sizes: sm (36), md (40, default), lg (44); icon / icon-sm for square icon-only buttons
 * (give them an aria-label). `loading` shows a spinner, disables the button and swaps the
 * label for `loadingText`. `asChild` styles a <Link> or <a> as a button. For anything that
 * isn't a button element, `kyraButtonClass()` returns the same classes.
 */

export type TKyraButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "danger-solid" | "link";
export type TKyraButtonSize = "sm" | "md" | "lg" | "icon" | "icon-sm";

const BASE =
  "inline-flex shrink-0 select-none items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-medium outline-none transition-colors " +
  "focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)] focus-visible:ring-offset-1 focus-visible:ring-offset-[var(--ky-bg-surface)] " +
  "disabled:pointer-events-none aria-disabled:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0";

const VARIANTS: Record<TKyraButtonVariant, string> = {
  primary:
    "bg-[var(--ky-brand-solid)] text-[var(--ky-brand-on-solid)] shadow-[var(--ky-shadow-xs)] hover:bg-[var(--ky-primary-hover)] active:bg-[var(--ky-primary-pressed)] " +
    "disabled:bg-[var(--ky-bg-surface-sunken)] disabled:text-[var(--ky-text-disabled)] disabled:shadow-none " +
    // Loading keeps the brand colour ("Saving…" in the design); only plain disabled goes grey.
    "data-[loading=true]:disabled:bg-[var(--ky-brand-solid)] data-[loading=true]:disabled:text-[var(--ky-brand-on-solid)]",
  secondary:
    "border border-[var(--ky-border-strong)] bg-[var(--ky-bg-surface)] text-[var(--ky-text)] hover:bg-[var(--ky-bg-surface-sunken)] active:bg-[var(--ky-border)] " +
    "disabled:text-[var(--ky-text-disabled)]",
  ghost: "text-[var(--ky-text)] hover:bg-[var(--ky-bg-surface-sunken)] active:bg-[var(--ky-border)] disabled:text-[var(--ky-text-disabled)]",
  danger:
    "bg-[var(--ky-danger-bg)] text-[var(--ky-danger)] hover:bg-[color-mix(in_oklab,var(--ky-danger)_18%,var(--ky-bg-surface))] " +
    "active:bg-[color-mix(in_oklab,var(--ky-danger)_26%,var(--ky-bg-surface))] disabled:opacity-50",
  "danger-solid": "bg-[var(--ky-danger)] text-white hover:bg-[color-mix(in_oklab,var(--ky-danger)_88%,black)] active:bg-[color-mix(in_oklab,var(--ky-danger)_78%,black)] disabled:opacity-50",
  link: "h-auto rounded-md px-0 text-[var(--ky-primary-text)] underline-offset-4 hover:underline disabled:text-[var(--ky-text-disabled)]",
};

const SIZES: Record<TKyraButtonSize, string> = {
  sm: "h-9 px-3",
  md: "h-10 px-4",
  lg: "h-11 px-5 text-[15px]",
  icon: "size-10 p-0",
  "icon-sm": "size-9 rounded-lg p-0",
};

/** Button classes for elements that aren't <KyraButton> (e.g. a label or a custom trigger). */
export function kyraButtonClass({ variant = "primary", size = "md", className }: { variant?: TKyraButtonVariant; size?: TKyraButtonSize; className?: string } = {}) {
  return cn(BASE, VARIANTS[variant], variant !== "link" && SIZES[size], className);
}

export type TKyraButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: TKyraButtonVariant;
  size?: TKyraButtonSize;
  loading?: boolean;
  /** Label while loading, e.g. "Saving…". Defaults to the normal label. */
  loadingText?: ReactNode;
  /** Render the child (e.g. a router <Link>) with the button's look. */
  asChild?: boolean;
};

export const KyraButton = forwardRef<HTMLButtonElement, TKyraButtonProps>(
  ({ variant = "primary", size = "md", loading = false, loadingText, asChild = false, disabled, className, children, type, ...props }, ref) => {
    const classes = kyraButtonClass({ variant, size, className });
    if (asChild) {
      return (
        <Slot ref={ref} className={classes} aria-disabled={disabled || loading || undefined} {...props}>
          {children}
        </Slot>
      );
    }
    return (
      <button ref={ref} type={type ?? "button"} disabled={disabled || loading} aria-busy={loading || undefined} data-loading={loading || undefined} className={classes} {...props}>
        {loading && <Loader2 className="animate-spin" aria-hidden />}
        {loading && loadingText !== undefined ? loadingText : children}
      </button>
    );
  },
);
KyraButton.displayName = "KyraButton";
