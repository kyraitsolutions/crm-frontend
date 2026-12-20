import { CheckCircle2, ClipboardList, Flag, KeyRound, Link2, LogIn, MonitorUp, ShieldCheck, Unplug, UserRound, type LucideIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { FaFacebook, FaInstagram } from "react-icons/fa";
import { useNavigate } from "react-router-dom";

import { KyraButton } from "@/components/kyra/kyra-button";
import { FACEBOOK_PATHS } from "@/constants/routes/facebook.path";
import { cn } from "@/lib/utils";
import { WA_CARD, WhatsAppPageHeader, WhatsAppStateCard } from "@/pages/Channels/whatsapp/settings/WhatsAppPageHeader";
import { ToastMessageService } from "@/services";
import { useAuthStore } from "@/stores";
import { useIntegrationStore } from "@/stores/integration.store";
import type { ApiError } from "@/types";

import { metaService } from "../services/meta.service";
import { useCanManageFacebook } from "../settings/facebook-ui";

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
 * Settings › Facebook before a Page is connected: the "Not connected" state of Page & connection,
 * inside the docked Facebook menu (same pattern as Settings › WhatsApp). Connecting opens Meta's
 * login in a pop-up; when it closes, we check the connection and open Overview.
 */
export const Facebook = () => {
  const navigate = useNavigate();
  const accountId = useAuthStore((state) => state.accountId);
  const getIntegration = useIntegrationStore((state) => state.getIntegration);
  const canManage = useCanManageFacebook();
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
        toast.success("Facebook connected");
        navigate(FACEBOOK_PATHS.OVERVIEW);
      }
    } finally {
      setConnecting(false);
    }
  };

  const handleConnect = async () => {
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

  return (
    <div className="w-full">
      <WhatsAppPageHeader eyebrow="Facebook" icon={Link2} title="Page & connection" description="Connect your Facebook Page to receive Lead Ads leads, posts and insights in Kyra." />
      <WhatsAppStateCard
        icon={Unplug}
        dashed
        title="Facebook isn't connected to this account"
        description={
          canManage
            ? "Connect a Facebook Page to get its Lead Ads leads in Kyra the moment they come in."
            : "Connect a Facebook Page to get its Lead Ads leads in Kyra. Ask an admin to connect it."
        }
        action={
          canManage ? (
            <KyraButton size="md" onClick={() => void handleConnect()} loading={connecting} loadingText="Waiting for Facebook…">
              <FaFacebook className="size-4" aria-hidden /> Connect Facebook
            </KyraButton>
          ) : undefined
        }
      />
      <ConnectGuide />
    </div>
  );
};

const STEPS: { icon: LucideIcon; title: string; detail: string }[] = [
  { icon: LogIn, title: "Sign in with Facebook", detail: "Meta's window opens. Use the Facebook account that manages your Page." },
  { icon: Flag, title: "Choose your Pages", detail: "Tick the Pages, and their Instagram accounts, that Kyra may use." },
  { icon: KeyRound, title: "Keep the permissions on", detail: "Leave Pages and leads access ticked, or leads and forms can't reach Kyra." },
  { icon: CheckCircle2, title: "Start receiving leads", detail: "Kyra opens Overview. New Lead Ads leads land in Leads Centre within seconds." },
];

const NEEDS: { icon: LucideIcon | typeof FaInstagram; text: string }[] = [
  { icon: UserRound, text: "A Facebook account with full control of the Page (admin access)" },
  { icon: ClipboardList, text: "A Lead Ads form on the Page, or one you'll create in Meta Ads Manager" },
  { icon: FaInstagram, text: "Optional: an Instagram professional account linked to the Page" },
  { icon: MonitorUp, text: "Pop-ups allowed for this site: Meta's login opens in a small window" },
];

/** What happens when you press Connect, and what to have ready: fewer half-finished logins. */
function ConnectGuide() {
  return (
    <div className="mt-4 grid grid-cols-1 gap-4 [&>*]:min-w-0 lg:grid-cols-2">
      <section aria-labelledby="fb-connect-steps" className={cn(WA_CARD, "p-5 sm:p-6")}>
        <h2 id="fb-connect-steps" className="text-[15px] font-semibold text-[var(--ky-text)]">
          How connecting works
        </h2>
        <p className="mt-1 text-sm text-[var(--ky-text-secondary)]">About 2 minutes, all in Meta's own window.</p>
        <ol className="mt-4 space-y-4">
          {STEPS.map(({ icon: Icon, title, detail }, i) => (
            <li key={title} className="flex gap-3">
              <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-[var(--ky-primary-subtle)] text-[var(--ky-primary-text)]" aria-hidden>
                <Icon className="size-4" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-medium text-[var(--ky-text)]">
                  <span className="sr-only">Step {i + 1}: </span>
                  {title}
                </p>
                <p className="mt-0.5 text-sm leading-6 text-[var(--ky-text-secondary)]">{detail}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>
      <section aria-labelledby="fb-connect-needs" className={cn(WA_CARD, "p-5 sm:p-6")}>
        <h2 id="fb-connect-needs" className="text-[15px] font-semibold text-[var(--ky-text)]">
          What you'll need
        </h2>
        <p className="mt-1 text-sm text-[var(--ky-text-secondary)]">Have these ready before you start.</p>
        <ul className="mt-4 space-y-3.5">
          {NEEDS.map(({ icon: Icon, text }) => (
            <li key={text} className="flex gap-3 text-sm leading-6 text-[var(--ky-text)]">
              <Icon className="mt-1 size-4 shrink-0 text-[var(--ky-text-secondary)]" aria-hidden />
              {text}
            </li>
          ))}
        </ul>
        <p className="mt-5 flex items-start gap-2 rounded-xl bg-[var(--ky-bg-surface-sunken)] px-3.5 py-3 text-sm leading-6 text-[var(--ky-text-secondary)]">
          <ShieldCheck className="mt-1 size-4 shrink-0" aria-hidden />
          Kyra never sees your Facebook password. Meta gives Kyra access only to the Pages you tick, and you can disconnect any time.
        </p>
      </section>
    </div>
  );
}

export default Facebook;
