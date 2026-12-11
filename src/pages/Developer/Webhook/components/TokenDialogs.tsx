import { Check, Copy, Eye, EyeOff, KeyRound, MailCheck, ShieldCheck, Tag, TriangleAlert } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";

import { KyraButton, kyraInputClass } from "@/components/kyra";
import { OtpCodeInput } from "@/components/kyra/otp-code-input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { WORKSPACE_DIALOG } from "@/components/workspace/workspace-editor";
import { cn } from "@/lib/utils";
import { AuthField } from "@/pages/Auth/components/form/auth-field";
import type { ApiError } from "@/types";
import { webhookService } from "../services/webhook.service";
import type { TWebhookToken } from "../types/webhook.type";
import { copyText } from "../utils/copy-text";

// Settings › Webhooks dialogs: create a token, see a new token once, show a token again after an
// email code, delete a token.

/** Icon button that copies `text` and shows a tick for a moment. */
export function CopyButton({ text, label, size = "icon-sm", withText, className }: { text: string; label: string; size?: "icon-sm" | "sm"; withText?: boolean; className?: string }) {
  const [copied, setCopied] = useState(false);
  const [failed, setFailed] = useState(false);
  const copy = async () => {
    const ok = await copyText(text);
    setCopied(ok);
    setFailed(!ok);
    window.setTimeout(() => {
      setCopied(false);
      setFailed(false);
    }, 1600);
  };
  const Icon = copied ? Check : Copy;
  return (
    <KyraButton
      variant={withText ? "secondary" : "ghost"}
      size={withText ? "sm" : size}
      onClick={() => void copy()}
      aria-label={copied ? "Copied" : failed ? "Couldn't copy: select the text and copy it" : label}
      title={copied ? "Copied" : label}
      className={className}
    >
      <Icon className={cn("size-4", copied && "text-ky-success")} aria-hidden />
      {withText && (copied ? "Copied" : failed ? "Select and copy" : "Copy")}
      <span aria-live="polite" className="sr-only">
        {copied ? "Copied" : ""}
      </span>
    </KyraButton>
  );
}

/** The full token: masked until "show", with copy. */
export function TokenSecret({ token, startVisible = true }: { token: string; startVisible?: boolean }) {
  const [visible, setVisible] = useState(startVisible);
  return (
    <div className="rounded-xl border border-[var(--ky-border)] bg-[var(--ky-bg-surface-sunken)] p-3">
      <code data-testid="token-secret" className="block break-all font-mono text-[13px] leading-5 text-[var(--ky-text)]">
        {visible ? token : `${token.slice(0, 12)}${"•".repeat(28)}`}
      </code>
      <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
        <KyraButton variant="ghost" size="sm" onClick={() => setVisible((v) => !v)}>
          {visible ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
          {visible ? "Hide" : "Show"}
        </KyraButton>
        <CopyButton text={token} label="Copy token" withText />
      </div>
    </div>
  );
}

const textareaClass = cn(kyraInputClass, "h-auto min-h-20 resize-y py-2.5");

export function CreateTokenDialog({
  open,
  onOpenChange,
  onCreate,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreate: (input: { name: string; description?: string }) => Promise<void>;
}) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName("");
    setDescription("");
    setError("");
  }, [open]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return setError("Give the token a name, such as where it will be used.");
    if (trimmed.length > 60) return setError("Use up to 60 characters.");
    setSaving(true);
    try {
      await onCreate({ name: trimmed, ...(description.trim() ? { description: description.trim() } : {}) });
    } catch (e) {
      setError((e as ApiError)?.message || "Couldn't create the token. Try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !saving && onOpenChange(next)}>
      <DialogContent className={WORKSPACE_DIALOG}>
        <form onSubmit={submit} noValidate>
          <DialogHeader>
            <DialogTitle>Create API token</DialogTitle>
            <DialogDescription>Use one token per website or tool, so you can pause or delete it without affecting the others.</DialogDescription>
          </DialogHeader>
          <div className="mt-5 grid gap-4">
            <AuthField
              id="token-name"
              icon={<Tag />}
              label="Name"
              requirement="required"
              placeholder="e.g. Website contact form"
              maxLength={60}
              autoFocus
              value={name}
              error={error}
              onChange={(e) => {
                setName(e.target.value);
                setError("");
              }}
            />
            <div className="flex flex-col gap-1.5">
              <label htmlFor="token-description" className="text-sm font-medium text-[var(--ky-text)]">
                Description <span className="font-normal text-[var(--ky-text-secondary)]">(optional)</span>
              </label>
              <textarea
                id="token-description"
                className={textareaClass}
                maxLength={200}
                placeholder="Where it's used or who looks after it"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter className="mt-6">
            <KyraButton variant="secondary" onClick={() => onOpenChange(false)} disabled={saving}>
              Cancel
            </KyraButton>
            <KyraButton type="submit" loading={saving} loadingText="Creating…">
              Create token
            </KyraButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Right after creating: the full token, once. */
export function NewTokenDialog({ created, onClose }: { created: { name: string; token: string } | null; onClose: () => void }) {
  return (
    <Dialog open={Boolean(created)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className={cn(WORKSPACE_DIALOG, "sm:max-w-lg")}>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <KeyRound className="size-5 text-[var(--ky-primary-text)]" aria-hidden /> {created?.name} is ready
          </DialogTitle>
          <DialogDescription>Copy the token now and add it to your website or tool. Your other tokens keep working.</DialogDescription>
        </DialogHeader>
        {created && (
          <div className="mt-4 grid gap-3">
            <TokenSecret token={created.token} />
            <p className="flex items-start gap-2 text-xs text-[var(--ky-text-secondary)]">
              <ShieldCheck className="mt-0.5 size-3.5 shrink-0" aria-hidden />
              Keep it secret, like a password. To see it again later, we'll email you a code first.
            </p>
          </div>
        )}
        <DialogFooter className="mt-4">
          <KyraButton onClick={onClose}>Done</KyraButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

type TRevealStep = "checking" | "ask" | "code" | "shown" | "error";

/** Show a token again: straight away if a code was confirmed in the last few minutes, otherwise after an email code. */
/** "owner@example.com" → "ow•••@example.com" (same as the server's mask). */
export const maskEmail = (email: string) => {
  const [name, domain] = email.split("@");
  if (!domain) return email;
  return `${name.slice(0, 2)}${"•".repeat(Math.max(3, Math.min(6, name.length - 2)))}@${domain}`;
};

export function RevealTokenDialog({
  accountId,
  email,
  token,
  onClose,
  onRevealed,
}: {
  accountId: string;
  /** The signed-in user's login email: the only place the code is sent. */
  email?: string;
  token: TWebhookToken | null;
  onClose: () => void;
  onRevealed?: (token: string) => void;
}) {
  const [step, setStep] = useState<TRevealStep>("checking");
  const [secret, setSecret] = useState("");
  const [sentTo, setSentTo] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const show = (value: string) => {
    setSecret(value);
    setStep("shown");
    onRevealed?.(value);
  };

  useEffect(() => {
    if (!token) return;
    let live = true;
    setStep("checking");
    setSecret("");
    setCode("");
    setError("");
    webhookService
      .reveal(accountId, token.id)
      .then((res) => live && res?.doc?.token && show(res.doc.token))
      .catch((e: ApiError) => {
        if (!live) return;
        if (e?.code === "REVEAL_CODE_REQUIRED") setStep("ask");
        else {
          setError(e?.message || "Couldn't load the token. Try again.");
          setStep("error");
        }
      });
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token?.id, accountId]);

  const sendCode = async () => {
    setBusy(true);
    setError("");
    try {
      const res = await webhookService.sendRevealCode(accountId);
      setSentTo(res?.doc?.sentTo || "your email");
      setCode("");
      setStep("code");
    } catch (e) {
      setError((e as ApiError)?.message || "Couldn't send the code. Try again.");
    } finally {
      setBusy(false);
    }
  };

  const verify = async (event?: FormEvent) => {
    event?.preventDefault();
    if (!token) return;
    if (code.length < 6) return setError("Enter the 6-digit code from the email.");
    setBusy(true);
    setError("");
    try {
      const res = await webhookService.reveal(accountId, token.id, code);
      show(res?.doc?.token || "");
    } catch (e) {
      const err = e as ApiError;
      setError(err?.message || "Couldn't check the code. Try again.");
      if (err?.code === "WEBHOOK_TOKEN_NOT_REVEALABLE") setStep("error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={Boolean(token)} onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent className={cn(WORKSPACE_DIALOG, "sm:max-w-lg")}>
        <DialogHeader>
          <DialogTitle>{token?.name}</DialogTitle>
          <DialogDescription>
            {step === "shown" ? "Copy the token and keep it secret." : "To keep tokens safe, confirm it's you with a code sent to your email."}
          </DialogDescription>
        </DialogHeader>

        {step === "checking" && (
          <div className="mt-4 h-24 animate-pulse rounded-xl bg-[var(--ky-bg-surface-sunken)]" aria-busy="true" aria-label="Loading the token" />
        )}

        {step === "ask" && (
          <div className="mt-4 flex items-start gap-3 rounded-xl bg-[var(--ky-bg-surface-sunken)] p-4 text-sm text-[var(--ky-text-secondary)]">
            <MailCheck className="mt-0.5 size-5 shrink-0 text-[var(--ky-primary-text)]" aria-hidden />
            <p>
              We'll email a 6-digit code to <span className="font-medium text-[var(--ky-text)]">{email ? maskEmail(email) : "your login email"}</span>, the email you sign in with. After you
              enter it, you can see your tokens for the next few minutes without another code.
            </p>
          </div>
        )}

        {step === "code" && (
          <form id="reveal-code-form" onSubmit={verify} className="mt-4 grid gap-3">
            <p className="text-sm text-[var(--ky-text-secondary)]">
              Enter the code we sent to <span className="font-medium text-[var(--ky-text)]">{sentTo}</span>.
            </p>
            <OtpCodeInput
              id="reveal-code"
              label="Verification code"
              value={code}
              onChange={(value) => {
                setCode(value);
                setError("");
              }}
              invalid={Boolean(error)}
              disabled={busy}
              autoFocus
            />
            <KyraButton variant="link" className="justify-self-start text-sm" onClick={() => void sendCode()} disabled={busy}>
              Send a new code
            </KyraButton>
          </form>
        )}

        {step === "shown" && <div className="mt-4">{secret && <TokenSecret token={secret} />}</div>}

        {error && (
          <p role="alert" className="mt-3 flex items-start gap-2 text-sm text-ky-danger">
            <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden /> {error}
          </p>
        )}

        <DialogFooter className="mt-5">
          {step === "ask" && (
            <>
              <KyraButton variant="secondary" onClick={onClose} disabled={busy}>
                Cancel
              </KyraButton>
              <KyraButton onClick={() => void sendCode()} loading={busy} loadingText="Sending…">
                <MailCheck className="size-4" aria-hidden /> Email me a code
              </KyraButton>
            </>
          )}
          {step === "code" && (
            <>
              <KyraButton variant="secondary" onClick={onClose} disabled={busy}>
                Cancel
              </KyraButton>
              <KyraButton type="submit" form="reveal-code-form" loading={busy} loadingText="Checking…">
                Show token
              </KyraButton>
            </>
          )}
          {(step === "shown" || step === "error" || step === "checking") && (
            <KyraButton variant={step === "shown" ? "primary" : "secondary"} onClick={onClose}>
              {step === "shown" ? "Done" : "Close"}
            </KyraButton>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function DeleteTokenDialog({ token, onClose, onConfirm }: { token: TWebhookToken | null; onClose: () => void; onConfirm: () => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const confirm = async () => {
    setBusy(true);
    try {
      await onConfirm();
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog open={Boolean(token)} onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent className={WORKSPACE_DIALOG}>
        <DialogHeader>
          <DialogTitle>Delete {token?.name}?</DialogTitle>
          <DialogDescription>
            Anything sending leads with this token stops working straight away. To stop it for a while instead, pause it. This can't be undone.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="mt-5">
          <KyraButton variant="secondary" onClick={onClose} disabled={busy}>
            Cancel
          </KyraButton>
          <KyraButton variant="danger-solid" onClick={() => void confirm()} loading={busy} loadingText="Deleting…">
            Delete token
          </KyraButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
