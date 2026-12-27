import { useEffect, useRef, useState } from "react";

import { ToastMessageService } from "@/services";
import { useAuthStore } from "@/stores";
import { useIntegrationStore } from "@/stores/integration.store";
import type { ApiError } from "@/types";

import { metaService } from "../services/meta.service";

const toast = new ToastMessageService();
const META_OAUTH_ERROR = "META_OAUTH_ERROR";

/** The callback page's error codes, in words. */
const CONNECT_ERRORS: Record<string, string> = {
  missing_code: "Facebook wasn't connected: Meta's window closed before it finished.",
  missing_state: "That Facebook login expired. Press Connect Facebook again.",
  invalid_state: "That Facebook login expired. Press Connect Facebook again.",
  missing_account: "Facebook couldn't be connected to this workspace. Sign in again and retry.",
  missing_organization: "Facebook couldn't be connected to this workspace. Sign in again and retry.",
};

/**
 * Connect (or reconnect) Facebook: opens Meta's login in a pop-up; when it closes, the integration
 * is read again and `onConnected` runs. Reconnecting is how a client grants new permissions
 * (ad accounts for Channels › Facebook › Ads) without disconnecting first.
 */
export function useFacebookConnect(onConnected?: () => void | Promise<void>, successText = "Facebook connected") {
  const accountId = useAuthStore((state) => state.accountId);
  const getIntegration = useIntegrationStore((state) => state.getIntegration);
  const [connecting, setConnecting] = useState(false);
  const timer = useRef<number | null>(null);
  const failed = useRef(false);

  useEffect(() => {
    // The callback page posts the result before it closes; only errors need words here.
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin || event.data?.type !== META_OAUTH_ERROR) return;
      failed.current = true;
      const code = String(event.data?.message ?? "");
      toast.error(CONNECT_ERRORS[code] || (code ? `Facebook wasn't connected: ${code.replace(/_/g, " ")}.` : "Facebook wasn't connected. Try again."));
    };
    window.addEventListener("message", onMessage);
    return () => {
      window.removeEventListener("message", onMessage);
      if (timer.current) window.clearInterval(timer.current);
    };
  }, []);

  const finish = async () => {
    try {
      const integration = await getIntegration("facebook", String(accountId));
      if (integration?.connected) {
        toast.success(successText);
        await onConnected?.();
      }
    } finally {
      setConnecting(false);
    }
  };

  const connect = async () => {
    if (!accountId || connecting) return;
    setConnecting(true);
    failed.current = false;
    try {
      const response = await metaService.connect({ accountId: String(accountId) });
      const signupUrl = (response as { doc?: { signupUrl?: string } } | undefined)?.doc?.signupUrl || "";
      if (!signupUrl) throw new Error("Meta didn't return a login link. Try again in a moment.");

      const popup = window.open(signupUrl, "meta-login", "width=600,height=720,left=200,top=80");
      if (!popup) {
        setConnecting(false);
        toast.error("Your browser blocked Meta's window. Allow pop-ups for this site and try again.");
        return;
      }
      // Closing Meta's window (finished or not) ends the wait; then we ask the API how it went.
      timer.current = window.setInterval(() => {
        if (!popup.closed) return;
        if (timer.current) window.clearInterval(timer.current);
        timer.current = null;
        if (failed.current) setConnecting(false);
        else void finish();
      }, 800);
    } catch (error) {
      setConnecting(false);
      toast.error((error as ApiError)?.message || "Couldn't start connecting Facebook. Try again.");
    }
  };

  return { connect, connecting };
}
