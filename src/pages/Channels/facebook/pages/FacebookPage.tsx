import { CheckCircle2, ClipboardList, Flag, KeyRound, Link2, LogIn, MonitorUp, ShieldCheck, Unplug, UserRound, type LucideIcon } from "lucide-react";
import { FaFacebook, FaInstagram } from "react-icons/fa";
import { useNavigate } from "react-router-dom";

import { KyraButton } from "@/components/kyra/kyra-button";
import { FACEBOOK_PATHS } from "@/constants/routes/facebook.path";
import { cn } from "@/lib/utils";
import { WA_CARD, WhatsAppPageHeader, WhatsAppStateCard } from "@/pages/Channels/whatsapp/settings/WhatsAppPageHeader";

import { useCanManageFacebook } from "../settings/facebook-ui";
import { useFacebookConnect } from "../utils/use-facebook-connect";

/**
 * Settings › Facebook before a Page is connected: the "Not connected" state of Page & connection,
 * inside the docked Facebook menu (same pattern as Settings › WhatsApp). Connecting opens Meta's
 * login in a pop-up; when it closes, we check the connection and open Overview.
 */
export const Facebook = () => {
  const navigate = useNavigate();
  const canManage = useCanManageFacebook();
  const { connect: handleConnect, connecting } = useFacebookConnect(() => navigate(FACEBOOK_PATHS.OVERVIEW));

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
