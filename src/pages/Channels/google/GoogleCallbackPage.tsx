import { CheckCircle2, XCircle } from "lucide-react";
import { useEffect } from "react";
import { useSearchParams } from "react-router-dom";

import { GOOGLE_PATHS } from "@/constants/routes/google.path";

import { GOOGLE_OAUTH_ERROR, GOOGLE_OAUTH_SUCCESS } from "./use-google-connect";

/**
 * Where Google's consent page sends the pop-up back (via the API). It tells the page that opened it
 * how it went, then closes; opened on its own (no opener), it goes to Connection.
 */
export default function GoogleCallbackPage() {
  const [searchParams] = useSearchParams();
  const ok = searchParams.get("status") === "success";
  const message = searchParams.get("message");

  useEffect(() => {
    window.opener?.postMessage({ type: ok ? GOOGLE_OAUTH_SUCCESS : GOOGLE_OAUTH_ERROR, message }, window.location.origin);
    window.close();
    if (!window.opener) window.location.replace(GOOGLE_PATHS.CONNECTION);
  }, [ok, message]);

  const Icon = ok ? CheckCircle2 : XCircle;
  return (
    <main className="grid min-h-screen place-items-center bg-[var(--ky-bg-canvas,#f9fafb)] px-6">
      <div className="flex flex-col items-center text-center" role="status">
        <Icon className={ok ? "size-8 text-[var(--ky-success)]" : "size-8 text-[var(--ky-danger)]"} aria-hidden />
        <p className="mt-3 text-base font-semibold text-[var(--ky-text)]">{ok ? "Google connected" : "Google wasn't connected"}</p>
        <p className="mt-1 text-sm text-[var(--ky-text-secondary)]">You can close this window.</p>
      </div>
    </main>
  );
}
