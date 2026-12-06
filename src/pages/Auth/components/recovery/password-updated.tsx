import { useNavigate } from "react-router-dom";

import { AuthPrimaryButton } from "../form/auth-buttons";
import { AuthHeading } from "../form/auth-heading";
import { RecoveryIllustration } from "./recovery-illustration";

// Figma 16 · Password updated. No auto-redirect: the user decides when to leave.
export const PasswordUpdated = () => {
  const navigate = useNavigate();
  return (
    <div className="flex flex-col gap-4">
      <RecoveryIllustration variant="success" />
      <AuthHeading align="center" overline="Password recovery" title="Password updated" description="You can now sign in with your new password." />
      <AuthPrimaryButton onClick={() => navigate("/login", { replace: true })}>Back to sign in</AuthPrimaryButton>
    </div>
  );
};
