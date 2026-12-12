import { useState } from "react";

import { PasswordStrength } from "@/components/kyra";
import { AuthService } from "@/services";
import type { ApiError } from "@/types";
import { meetsPasswordRules } from "@/utils/password.utils";
import { networkOrServerAlert, toResetLinkError, type TAuthAlert, type TResetLinkError } from "../../utils/auth-errors";
import { AuthAlertSlot } from "../form/auth-alert";
import { AuthPrimaryButton } from "../form/auth-buttons";
import { AuthField, PasswordToggle } from "../form/auth-field";
import { AuthHeading } from "../form/auth-heading";

// Figma 15 · Set new password. Same rules and meter as sign-up (utils/password.utils.ts).
// Contract: POST /api/auth/reset-password { resetToken, newPassword } → 201.
// RESET_LINK_* errors go to the page (it swaps to the "link expired" view).

const authService = new AuthService();

type TProps = {
  resetToken: string;
  onUpdated: () => void;
  onLinkError: (error: TResetLinkError) => void;
  onReject: () => void;
};

export const SetPasswordStep = ({ resetToken, onUpdated, onLinkError, onReject }: TProps) => {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [errors, setErrors] = useState<{ password?: string; confirm?: string }>({});
  const [alert, setAlert] = useState<TAuthAlert | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;

    const next = {
      password: meetsPasswordRules(password) ? undefined : "Your password doesn't meet all the rules below.",
      confirm: !confirm ? "Confirm your new password." : confirm !== password ? "Passwords don't match." : undefined,
    };
    setErrors(next);
    if (next.password || next.confirm) return onReject();

    try {
      setSaving(true);
      setAlert(null);
      await authService.resetPassword({ resetToken, newPassword: password });
      onUpdated();
    } catch (err) {
      const error = err as ApiError;
      onReject();
      if (error?.code === "WEAK_PASSWORD") return setErrors({ password: error.message });
      if (error?.code?.startsWith("RESET_LINK_") || error?.status === 401) return onLinkError(toResetLinkError(error));
      setAlert(
        networkOrServerAlert(error) ?? { tone: "danger", title: "Couldn't update your password", message: error?.message || "Please try again." },
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
      <AuthHeading overline="Password recovery" title="Set new password" description="Choose a new password for your Kyra account." />

      <AuthAlertSlot alert={alert} />

      <div className="flex flex-col gap-4">
        <AuthField
          id="new-password"
          name="new-password"
          label="New password"
          type={showPassword ? "text" : "password"}
          autoComplete="new-password"
          placeholder="Create a password"
          autoFocus
          value={password}
          error={errors.password}
          onChange={(e) => {
            setPassword(e.target.value);
            setErrors((v) => ({ ...v, password: undefined }));
          }}
          trailing={<PasswordToggle shown={showPassword} onToggle={() => setShowPassword((v) => !v)} />}
        />
        <PasswordStrength password={password} />
      </div>

      <AuthField
        id="confirm-new-password"
        name="confirm-new-password"
        label="Confirm new password"
        type={showConfirm ? "text" : "password"}
        autoComplete="new-password"
        placeholder="Re-enter your password"
        value={confirm}
        error={errors.confirm}
        onChange={(e) => {
          setConfirm(e.target.value);
          setErrors((v) => ({ ...v, confirm: undefined }));
        }}
        trailing={<PasswordToggle shown={showConfirm} onToggle={() => setShowConfirm((v) => !v)} />}
      />

      <AuthPrimaryButton type="submit" loading={saving} loadingText="Updating…">
        Update password
      </AuthPrimaryButton>
    </form>
  );
};
