import { useNavigate } from "react-router-dom";

import type { TResetLinkError } from "../../utils/auth-errors";
import { AuthAlert } from "../form/auth-alert";
import { AuthPrimaryButton, AuthTextLink } from "../form/auth-buttons";
import { AuthHeading } from "../form/auth-heading";

/** Reset link expired / used / broken: explain, then one way forward. */
export const ResetLinkProblem = ({ error }: { error: TResetLinkError }) => {
  const navigate = useNavigate();
  return (
    <div className="flex flex-col gap-4">
      <AuthHeading overline="Password recovery" title="Reset your password" description="This reset link can’t be used." />
      <AuthAlert tone={error.tone} title={error.title}>
        {error.message}
      </AuthAlert>
      <AuthPrimaryButton onClick={() => navigate("/forgot-password", { replace: true })}>Request a new link</AuthPrimaryButton>
      <AuthTextLink to="/login" className="self-center">
        Back to sign in
      </AuthTextLink>
    </div>
  );
};
