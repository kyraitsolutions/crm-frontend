import { useCallback, useState } from "react";

import { AuthService } from "@/services";
import type { ApiError } from "@/types";
import { toSendCodeAlert, type TAuthAlert } from "../utils/auth-errors";

const authService = new AuthService();

/** POST /auth/login-otp/request. Returns null on success, or the alert to show. */
export const useSendLoginCode = () => {
  const [sending, setSending] = useState(false);

  const send = useCallback(async (email: string): Promise<TAuthAlert | null> => {
    try {
      setSending(true);
      await authService.requestLoginOtp(email);
      return null;
    } catch (err) {
      return toSendCodeAlert(err as ApiError);
    } finally {
      setSending(false);
    }
  }, []);

  return { send, sending };
};
