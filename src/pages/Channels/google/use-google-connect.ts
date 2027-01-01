import { useEffect, useRef, useState } from "react";

import { ToastMessageService } from "@/services";
import { useAuthStore } from "@/stores";
import type { ApiError } from "@/types";

import { googleApi, type TGoogleProductKey } from "./google.api";

const toast = new ToastMessageService();
export const GOOGLE_OAUTH_SUCCESS = "GOOGLE_OAUTH_SUCCESS";
export const GOOGLE_OAUTH_ERROR = "GOOGLE_OAUTH_ERROR";

/** The callback page's error codes, in words. Other messages come from the server as text. */
const CONNECT_ERRORS: Record<string, string> = {
  invalid_state: "That Google sign-in expired. Press Connect again.",
  access_denied: "Google wasn't connected: access was not allowed on Google's page.",
  google_refused: "Google refused the sign-in. Try again, or use another Google account.",
  missing_code: "Google's window closed before it finished. Try again.",
  missing_account: "Google couldn't be connected to this workspace. Sign in to Kyra again and retry.",
};

export const googleErrorText = (code: string) => CONNECT_ERRORS[code] || (code ? `Google wasn't connected: ${code}` : "Google wasn't connected. Try again.");

/**
 * Connect Google, or allow one more product: opens Google's consent page in a pop-up; when it
 * closes, `onDone` runs so the page reads the connection again. Same flow as Facebook's.
 */
export function useGoogleConnect(onDone: () => void | Promise<void>) {
  const accountId = useAuthStore((state) => state.accountId);
  const [connecting, setConnecting] = useState<TGoogleProductKey | "all" | null>(null);
  const timer = useRef<number | null>(null);
  const result = useRef<"success" | "error" | null>(null);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if (event.data?.type === GOOGLE_OAUTH_SUCCESS) result.current = "success";
      if (event.data?.type === GOOGLE_OAUTH_ERROR) {
        result.current = "error";
        toast.error(googleErrorText(String(event.data?.message ?? "")));
      }
    };
    window.addEventListener("message", onMessage);
    return () => {
      window.removeEventListener("message", onMessage);
      if (timer.current) window.clearInterval(timer.current);
    };
  }, []);

  const connect = async (products: TGoogleProductKey[] = []) => {
    if (!accountId || connecting) return;
    setConnecting(products.length === 1 ? products[0] : "all");
    result.current = null;
    try {
      const { url } = await googleApi.connect(String(accountId), products);
      const popup = window.open(url, "google-login", "width=520,height=680,left=200,top=80");
      if (!popup) {
        setConnecting(null);
        toast.error("Your browser blocked Google's window. Allow pop-ups for this site and try again.");
        return;
      }
      timer.current = window.setInterval(() => {
        if (!popup.closed) return;
        if (timer.current) window.clearInterval(timer.current);
        timer.current = null;
        const ok = result.current === "success";
        void Promise.resolve(onDone()).finally(() => {
          setConnecting(null);
          if (ok) toast.success("Google connected");
        });
      }, 800);
    } catch (error) {
      setConnecting(null);
      toast.error((error as ApiError)?.message || "Couldn't start connecting Google. Try again.");
    }
  };

  return { connect, connecting };
}
