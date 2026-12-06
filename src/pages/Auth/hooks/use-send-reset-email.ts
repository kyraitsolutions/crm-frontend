import { useCallback, useState } from "react";

import { AuthService } from "@/services";
import type { ApiError } from "@/types";
import { toResetSendAlert, type TAuthAlert } from "../utils/auth-errors";

const authService = new AuthService();

/** POST /auth/forgot-password. Returns null on success, or the alert to show. */
export const useSendResetEmail = () => {
  const [sending, setSending] = useState(false);

  const send = useCallback(async (email: string): Promise<TAuthAlert | null> => {
    try {
      setSending(true);
      await authService.forgotPassword(email);
      return null;
    } catch (err) {
      return toResetSendAlert(err as ApiError);
    } finally {
      setSending(false);
    }
  }, []);

  return { send, sending };
};
