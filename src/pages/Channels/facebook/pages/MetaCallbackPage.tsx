import { CheckCircle2, XCircle } from "lucide-react";
import { useEffect } from "react";
import { useSearchParams } from "react-router-dom";

import { FACEBOOK_PATHS } from "@/constants/routes/facebook.path";

const META_OAUTH_SUCCESS = "META_OAUTH_SUCCESS";
const META_OAUTH_ERROR = "META_OAUTH_ERROR";

/**
 * Where Meta's login sends the pop-up back (via the API). It tells the page that opened it how it
 * went, then closes; opened on its own (no opener), it goes to Overview or back to Connect.
 */
export default function MetaCallbackPage() {
  const [searchParams] = useSearchParams();
  const status = searchParams.get("status");
  const message = searchParams.get("message");
  const ok = status === "success";

  useEffect(() => {
    window.opener?.postMessage({ type: ok ? META_OAUTH_SUCCESS : META_OAUTH_ERROR, message }, window.location.origin);
    window.close();
    if (!window.opener) window.location.replace(ok ? FACEBOOK_PATHS.OVERVIEW : FACEBOOK_PATHS.ROOT);
  }, [ok, message]);

  const Icon = ok ? CheckCircle2 : XCircle;
  return (
    <main className="grid min-h-screen place-items-center bg-[var(--ky-bg-canvas,#f9fafb)] px-6">
      <div className="flex flex-col items-center text-center" role="status">
        <Icon className={ok ? "size-8 text-[var(--ky-success)]" : "size-8 text-[var(--ky-danger)]"} aria-hidden />
        <p className="mt-3 text-base font-semibold text-[var(--ky-text)]">{ok ? "Facebook connected" : "Facebook wasn't connected"}</p>
        <p className="mt-1 text-sm text-[var(--ky-text-secondary)]">You can close this window.</p>
      </div>
    </main>
  );
}
