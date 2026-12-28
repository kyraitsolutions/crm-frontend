import { AnimatePresence, motion } from "framer-motion";
import { useState } from "react";
import { Link } from "react-router-dom";

import { KyraCheckbox, KyraPhoneField, PasswordStrength } from "@/components/kyra";
import { LEGAL_LINKS } from "@/constants/legal-links";
import { registerFieldId, type TRegisterController, type TRegisterValues } from "../../hooks/use-register-form";
import { AuthAlertSlot } from "../form/auth-alert";
import { AuthBackLink, AuthPrimaryButton, AuthTextLink, GoogleButton, OrDivider } from "../form/auth-buttons";
import { AuthField, PasswordToggle } from "../form/auth-field";
import { AuthHeading } from "../form/auth-heading";

// Figma: "N1 · Authentication · Light" → "11 · Create account" (7:124). Markup only;
// state and rules live in hooks/use-register-form.ts.

export const RegisterForm = ({ controller }: { controller: TRegisterController }) => {
  const { values, setValue, agreed, setAgreed, errors, alert, loading, googleLoading, submit, continueWithGoogle } = controller;
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  /** Shared props for a text field bound to `values[field]`. */
  const bind = (field: keyof TRegisterValues) => ({
    id: registerFieldId(field),
    value: values[field],
    error: errors[field],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => setValue(field, e.target.value),
  });

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <AuthBackLink to="/login">Back to sign in</AuthBackLink>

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

      <GoogleButton onClick={continueWithGoogle} disabled={loading || googleLoading} loading={googleLoading} />
      <OrDivider />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-3">
        <AuthField {...bind("firstName")} name="given-name" label="First name" autoComplete="given-name" placeholder="Priya" />
        <AuthField {...bind("lastName")} name="family-name" label="Last name" autoComplete="family-name" placeholder="Sharma" />
      </div>

      <AuthField
        {...bind("email")}
        name="email"
        label="Work email"
        type="email"
        inputMode="email"
        autoComplete="email"
        placeholder="priya@company.com"
      />

      <KyraPhoneField
        id={registerFieldId("phone")}
        label="Phone"
        requirement="optional"
        value={values.phone}
        error={errors.phone}
        onChange={(phone) => setValue("phone", phone)}
        placeholder="98765 43210"
      />

      <div className="flex flex-col gap-3">
        <AuthField
          {...bind("password")}
          name="new-password"
          label="Password"
          type={showPassword ? "text" : "password"}
          autoComplete="new-password"
          placeholder="Create a password"
          trailing={<PasswordToggle shown={showPassword} onToggle={() => setShowPassword((v) => !v)} />}
        />
        <PasswordStrength password={values.password} />
      </div>

      <AuthField
        {...bind("confirmPassword")}
        name="confirm-password"
        label="Confirm password"
        type={showConfirm ? "text" : "password"}
        autoComplete="new-password"
        placeholder="Re-enter your password"
        trailing={<PasswordToggle shown={showConfirm} onToggle={() => setShowConfirm((v) => !v)} />}
      />

      <div className="flex flex-col gap-1.5">
        <KyraCheckbox
          id={registerFieldId("terms")}
          checked={agreed}
          invalid={!!errors.terms}
          onCheckedChange={setAgreed}
          label={
            <>
              I agree to the{" "}
              <a href={LEGAL_LINKS.terms} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()} className="font-medium text-ky-primary-text underline-offset-2 hover:underline">
                Terms
              </a>{" "}
              and{" "}
              <a href={LEGAL_LINKS.privacy} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()} className="font-medium text-ky-primary-text underline-offset-2 hover:underline">
                Privacy Policy
              </a>
            </>
          }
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

      <AuthTextLink to="/login" className="text-center">
        Already have an account? Sign in
      </AuthTextLink>
    </form>
  );
};
