import { CircleCheck, Loader2, Mail, MailX, TriangleAlert, type LucideIcon } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";

import { KyraBareFrame } from "@/components/shell/kyra-bare-frame";
import { cn } from "@/lib/utils";
import { clearSession } from "@/pages/Auth/utils/auth-session";
import { InvitationService, type TInvitation } from "@/services/invitation.service";
import { useAuthStore } from "@/stores";
import type { ApiError } from "@/types";
import { takeTokenFromUrl } from "@/utils/url-token";

// Accept team invitation (Figma N1 "03"): opened from the invitation email at /invite#token=….
// Public: works signed out, or signed in as someone else (then Accept ends that session first).

type TState =
  | { step: "checking" }
  | { step: "problem"; title: string; text: string }
  | { step: "ready"; invite: TInvitation }
  | { step: "joined"; invite: TInvitation }
  | { step: "declined"; invite: TInvitation };

const service = new InvitationService();
const BUTTON = "inline-flex h-10 items-center justify-center gap-2 rounded-xl px-4 text-sm font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)] disabled:opacity-60";
const OUTLINE = cn(BUTTON, "border border-[var(--ky-border-strong,var(--ky-border))] bg-[var(--ky-bg-surface)] text-[var(--ky-text)] hover:bg-[var(--ky-bg-surface-sunken)]");
const PRIMARY = cn(BUTTON, "bg-[var(--ky-brand-solid)] text-[var(--ky-brand-on-solid)] hover:bg-[var(--ky-primary-hover)]");

export function problemFor(error: ApiError | undefined) {
  if (error?.code === "INVITE_EXPIRED" || error?.status === 410)
    return { title: "This invitation has expired", text: "Ask the person who invited you to send a new one." };
  if (error?.code === "INVITE_DECLINED") return { title: "You declined this invitation", text: "Ask for a new invitation if you'd like to join." };
  if (error?.code === "INVITE_INVALID" || error?.status === 404)
    return { title: "This invitation link isn't valid", text: "Open the link from your invitation email again, or ask for a new one." };
  return { title: "Couldn't open the invitation", text: error?.message || "Check your connection and try again." };
}

export const AcceptInvitationPage = () => {
  const navigate = useNavigate();
  const [token] = useState(takeTokenFromUrl);
  const [state, setState] = useState<TState>({ step: "checking" });
  const [busy, setBusy] = useState<"accept" | "decline" | null>(null);
  const signedInEmail = useAuthStore((s) => s.user?.email);

  useEffect(() => {
    if (!token) {
      setState({ step: "problem", ...problemFor({ status: 404, code: "INVITE_INVALID", message: "" }) });
      return;
    }
    service
      .check(token)
      .then((res) => {
        const invite = res.data?.doc as TInvitation;
        if (invite.status === "ACCEPTED") setState({ step: "joined", invite });
        else if (invite.status === "DECLINED") setState({ step: "problem", ...problemFor({ status: 409, code: "INVITE_DECLINED", message: "" }) });
        else setState({ step: "ready", invite });
      })
      .catch((error: ApiError) => setState({ step: "problem", ...problemFor(error) }));
  }, [token]);

  const accept = async (invite: TInvitation) => {
    setBusy("accept");
    try {
      const res = await service.accept(token);
      const doc = res.data?.doc;
      // Signed in as someone else on this browser: end that session before handing over.
      if (signedInEmail && signedInEmail.toLowerCase() !== invite.email.toLowerCase()) clearSession();
      if (doc?.needsPassword && doc.setPasswordToken) {
        window.location.assign(`/reset-password#token=${encodeURIComponent(doc.setPasswordToken)}`);
        return;
      }
      setState({ step: "joined", invite });
    } catch (error) {
      setState({ step: "problem", ...problemFor(error as ApiError) });
    } finally {
      setBusy(null);
    }
  };

  const decline = async (invite: TInvitation) => {
    setBusy("decline");
    try {
      await service.decline(token);
      setState({ step: "declined", invite });
    } catch (error) {
      setState({ step: "problem", ...problemFor(error as ApiError) });
    } finally {
      setBusy(null);
    }
  };

  const openKyra = () => {
    const invite = state.step === "joined" ? state.invite : null;
    const sameUser = invite && signedInEmail?.toLowerCase() === invite.email.toLowerCase();
    navigate(sameUser ? "/dashboard" : "/login", { replace: true });
  };

  return (
    <KyraBareFrame>
      <div className="flex flex-1 items-center justify-center px-6 py-12">
        {state.step === "checking" ? (
          <Card icon={Mail} eyebrow="Team invitation" title="Opening your invitation…" busy />
        ) : state.step === "problem" ? (
          <Card icon={TriangleAlert} tone="warning" title={state.title} text={state.text}>
            <button type="button" onClick={() => navigate("/login")} className={cn(PRIMARY, "mt-6 w-full")}>
              Go to sign in
            </button>
          </Card>
        ) : state.step === "joined" ? (
          <Card icon={CircleCheck} tone="success" eyebrow="Team invitation" title={`You're in ${state.invite.workspaceName}`} text={`Sign in as ${state.invite.email} to start.`}>
            <button type="button" onClick={openKyra} className={cn(PRIMARY, "mt-6 w-full")}>
              Open Kyra
            </button>
          </Card>
        ) : state.step === "declined" ? (
          <Card icon={MailX} eyebrow="Team invitation" title="Invitation declined" text={`You won't join ${state.invite.workspaceName}. You can close this page.`} />
        ) : (
          <Card
            icon={Mail}
            eyebrow="Team invitation"
            title={state.invite.inviterName ? `${state.invite.inviterName} invited you to ${state.invite.workspaceName}` : `You're invited to ${state.invite.workspaceName}`}
            text={`Accept to join the ${state.invite.workspaceName} workspace.`}
          >
            {state.invite.roleName && (
              <div className="mt-6 flex items-center justify-between gap-3">
                <span className="text-sm text-[var(--ky-text)]">Invited role</span>
                <span className="rounded-full bg-[var(--ky-info-bg)] px-4 py-1.5 text-xs font-medium text-[var(--ky-info)]">{state.invite.roleName}</span>
              </div>
            )}
            <div className="mt-5 grid grid-cols-2 gap-3">
              <button type="button" disabled={Boolean(busy)} onClick={() => void decline(state.invite)} className={OUTLINE}>
                {busy === "decline" && <Loader2 className="size-4 animate-spin" aria-hidden />}
                {busy === "decline" ? "Declining…" : "Decline"}
              </button>
              <button type="button" disabled={Boolean(busy)} onClick={() => void accept(state.invite)} className={PRIMARY}>
                {busy === "accept" && <Loader2 className="size-4 animate-spin" aria-hidden />}
                {busy === "accept" ? "Accepting…" : "Accept"}
              </button>
            </div>
          </Card>
        )}
      </div>
    </KyraBareFrame>
  );
};

function Card({
  icon: Icon,
  eyebrow,
  title,
  text,
  tone = "brand",
  busy,
  children,
}: {
  icon: LucideIcon;
  eyebrow?: string;
  title: string;
  text?: string;
  tone?: "brand" | "warning" | "success";
  busy?: boolean;
  children?: ReactNode;
}) {
  const tile =
    tone === "warning"
      ? "bg-[var(--ky-warning-bg)] text-[var(--ky-warning)]"
      : tone === "success"
        ? "bg-[var(--ky-success-bg)] text-[var(--ky-success)]"
        : "bg-[var(--ky-primary-subtle)] text-[var(--ky-primary-text)]";
  return (
    <section aria-busy={busy || undefined} aria-labelledby="invite-title" className="w-full max-w-[478px] rounded-2xl border border-[var(--ky-border)] bg-[var(--ky-bg-surface)] p-5 sm:p-[30px]">
      <span className={cn("grid size-[62px] place-items-center rounded-xl", tile)} aria-hidden>
        {busy ? <Loader2 className="size-6 animate-spin" /> : <Icon className="size-6" />}
      </span>
      {eyebrow && <p className="mt-6 text-[11px] font-semibold uppercase tracking-wide text-[var(--ky-primary-text)]">{eyebrow}</p>}
      <h1 id="invite-title" className="mt-2 text-2xl font-semibold leading-tight text-[var(--ky-text)] sm:text-[30px] sm:leading-[38px]">
        {title}
      </h1>
      {text && <p className="mt-3 text-sm text-[var(--ky-text-secondary)]">{text}</p>}
      {children}
    </section>
  );
}

export default AcceptInvitationPage;
