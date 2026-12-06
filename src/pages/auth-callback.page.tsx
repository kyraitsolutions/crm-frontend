import { MotionConfig, motion } from "framer-motion";
import { CircleAlert } from "lucide-react";
import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";

import { KyraLoader } from "@/components/Loader/kyra-loader";
import { COOKIES_STORAGE } from "@/constants";
import { fadeUp, staggerContainer } from "@/lib/motion";
import { KyraLogo } from "@/components/kyra";
import { AuthLinkButton, AuthPrimaryButton } from "@/pages/Auth/components";
import { CookieUtils } from "@/utils/cookie-storage.utils";
import { useThemedScreen } from "@/hooks/use-theme";

// Figma: "17 · Google sign-in · Loading" and "18 · Google sign-in · Failed".
// Success path unchanged: ?token=… → auth cookie → /dashboard.

export const AuthCallbackPage = () => {
  useThemedScreen(); // same theme as the sign-in screen it came from
  const location = useLocation();
  const navigate = useNavigate();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const token = new URLSearchParams(location.search).get("token");
    if (!token) {
      // Previously this showed a loader forever.
      setFailed(true);
      return;
    }
    CookieUtils.setItem(COOKIES_STORAGE.auth_token, token);
    navigate("/dashboard");
  }, [location.search, navigate]);

  const retryGoogle = () => {
    CookieUtils.clear();
    window.location.href = `${import.meta.env.VITE_API_URL}/api/auth/google`;
  };

  return (
    <MotionConfig reducedMotion="user">
      <main className="flex min-h-svh items-center justify-center bg-ky-bg-surface px-6 font-ky-ui text-ky-text">
        <motion.div
          className="flex w-full max-w-[400px] flex-col items-center gap-4 text-center"
          variants={staggerContainer(0.06)}
          initial="hidden"
          animate="visible"
        >
          <motion.div variants={fadeUp}>
            <KyraLogo tone="light" />
          </motion.div>
          <motion.div variants={fadeUp} className="flex size-[84px] items-center justify-center">
            {failed ? (
              <span className="flex size-[84px] items-center justify-center rounded-[14px] bg-ky-danger-bg">
                <CircleAlert className="size-8 text-ky-danger" strokeWidth={1.75} aria-hidden />
              </span>
            ) : (
              <KyraLoader size="lg" label="Signing you in" />
            )}
          </motion.div>
          <motion.div variants={fadeUp} className="flex flex-col gap-2" aria-live="polite">
            <p className="text-[11px] font-medium uppercase leading-4 tracking-[0.06em] text-ky-primary-hover">Google sign-in</p>
            <h1 className="font-ky-heading text-[32px] font-semibold leading-10">
              {failed ? "Google sign-in failed" : "Signing you in…"}
            </h1>
            <p className="text-sm leading-5 text-ky-text-secondary">
              {failed ? "Try again or use a different sign-in method." : "Finishing Google sign-in."}
            </p>
          </motion.div>
          {failed && (
            <motion.div variants={fadeUp} className="flex w-full flex-col gap-4">
              <AuthPrimaryButton type="button" onClick={retryGoogle}>
                Try again
              </AuthPrimaryButton>
              <AuthLinkButton onClick={() => navigate("/login", { replace: true })}>Back to sign in</AuthLinkButton>
            </motion.div>
          )}
        </motion.div>
      </main>
    </MotionConfig>
  );
};
