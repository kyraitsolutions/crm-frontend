import { AlertTriangle, CheckCircle2, ClipboardList, Copy, Eye, EyeOff, FlaskConical, KeyRound, MessageCircle, Power, RefreshCw, Users, type LucideIcon } from "lucide-react";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";

import DataLoader from "@/components/Loader/data-loader";
import { KyraButton } from "@/components/kyra/kyra-button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { LEADS_PATHS } from "@/constants/routes/leads.path";
import { cn } from "@/lib/utils";
import { copyText } from "@/pages/Developer/Webhook/utils/copy-text";
import { WA_CARD, WA_DANGER_SOFT, WhatsAppPageHeader, WhatsAppStateCard } from "@/pages/Channels/whatsapp/settings/WhatsAppPageHeader";
import { ToastMessageService } from "@/services";
import { useAuthStore } from "@/stores";
import type { ApiError } from "@/types";

import { googleApi, type TGoogleLeadForms } from "./google.api";
import { useCanManageGoogle } from "./GoogleConnectionPage";

const toast = new ToastMessageService();
const MUTED = "text-[var(--ky-text-secondary)]";
const when = (iso: string) => new Date(iso).toLocaleString(undefined, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

const STEPS: { icon: LucideIcon; title: string; detail: string }[] = [
  { icon: ClipboardList, title: "Open your lead form in Google Ads", detail: "Campaigns › Assets › Lead form: edit the form (or create one)." },
  { icon: KeyRound, title: "Add Kyra as the webhook", detail: "Under Lead delivery options › Webhook integration, paste the URL and the key below." },
  { icon: FlaskConical, title: "Send test data", detail: "Press \"Send test data\" in Google Ads. This page shows \"Test received\" within seconds." },
  { icon: MessageCircle, title: "Leads arrive with your follow-up", detail: "Each new lead lands in Leads Centre and your \"lead created\" automations, like the WhatsApp welcome, run." },
];

/**
 * Channels › Google › Lead forms: Google Ads lead form assets send leads straight to Kyra with the
 * workspace's webhook key. No Google sign-in needed. Test leads are shown here but never become leads.
 */
export default function GoogleLeadFormsPage() {
  const accountId = useAuthStore((state) => state.accountId);
  const canManage = useCanManageGoogle();
  const [forms, setForms] = useState<TGoogleLeadForms | null>(null);
  const [failed, setFailed] = useState(false);
  const [key, setKey] = useState<string | null>(null);
  const [showKey, setShowKey] = useState(false);
  const [busy, setBusy] = useState<"rotate" | "disable" | "key" | null>(null);
  const [confirm, setConfirm] = useState<"rotate" | "disable" | null>(null);

  const load = useCallback(async () => {
    if (!accountId) return;
    try {
      setForms(await googleApi.leadForms(String(accountId)));
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, [accountId]);

  useEffect(() => {
    void load();
  }, [load]);

  /** The key is fetched only when an editor asks for it (show or copy). */
  const ensureKey = async () => {
    if (key) return key;
    if (!accountId) return null;
    setBusy("key");
    try {
      const doc = await googleApi.leadFormsKey(String(accountId));
      setKey(doc.key);
      return doc.key;
    } catch (error) {
      toast.error((error as ApiError)?.message || "Couldn't load the key. Try again.");
      return null;
    } finally {
      setBusy(null);
    }
  };

  const copy = async (text: string | null, what: string) => {
    if (!text) return;
    if (await copyText(text)) toast.success(`${what} copied`);
    else toast.error(`Couldn't copy the ${what.toLowerCase()}. Select it and copy by hand.`);
  };

  const rotate = async () => {
    if (!accountId) return;
    setBusy("rotate");
    try {
      const doc = await googleApi.rotateLeadFormsKey(String(accountId));
      setForms(doc);
      setKey(doc.key);
      setShowKey(true);
      setConfirm(null);
      toast.success(forms?.enabled ? "New key ready. Paste it into every Google Ads lead form." : "Google Ads leads are on. Paste the key into your lead form.");
    } catch (error) {
      toast.error((error as ApiError)?.message || "Couldn't make a key. Try again.");
    } finally {
      setBusy(null);
    }
  };

  const disable = async () => {
    if (!accountId) return;
    setBusy("disable");
    try {
      setForms(await googleApi.disableLeadForms(String(accountId)));
      setKey(null);
      setShowKey(false);
      setConfirm(null);
      toast.success("Google Ads leads turned off");
    } catch (error) {
      toast.error((error as ApiError)?.message || "Couldn't turn leads off. Try again.");
    } finally {
      setBusy(null);
    }
  };

  const header = (
    <WhatsAppPageHeader
      eyebrow="Google Ads"
      icon={ClipboardList}
      title="Lead forms"
      description="Send Google Ads lead form leads straight into Kyra, where your WhatsApp follow-up starts at once."
      actions={
        forms?.enabled ? (
          <KyraButton variant="secondary" size="sm" onClick={() => void load()}>
            <RefreshCw className="size-4" aria-hidden /> Check again
          </KyraButton>
        ) : undefined
      }
    />
  );

  if (failed && !forms) {
    return (
      <div className="w-full">
        {header}
        <WhatsAppStateCard
          icon={AlertTriangle}
          tone="warning"
          title="Couldn't load Google Ads lead forms"
          action={
            <KyraButton variant="secondary" size="sm" onClick={() => void load()}>
              <RefreshCw className="size-4" aria-hidden /> Try again
            </KyraButton>
          }
        />
      </div>
    );
  }
  if (!forms) return <DataLoader className="h-[60vh]" />;

  return (
    <div className="w-full">
      {header}

      {!forms.enabled ? (
        <WhatsAppStateCard
          icon={ClipboardList}
          dashed
          title="Google Ads leads are off"
          description={
            canManage
              ? "Turn them on to get a webhook URL and key for your Google Ads lead forms."
              : "Ask an admin to turn on Google Ads leads for this account."
          }
          action={
            canManage ? (
              <KyraButton size="md" onClick={() => void rotate()} loading={busy === "rotate"} loadingText="Turning on…">
                <Power className="size-4" aria-hidden /> Turn on Google Ads leads
              </KyraButton>
            ) : undefined
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 [&>*]:min-w-0 lg:grid-cols-3">
          <section aria-labelledby="gl-webhook" className={cn(WA_CARD, "p-5 sm:p-6 lg:col-span-2")}>
            <h2 id="gl-webhook" className="text-[15px] font-semibold text-[var(--ky-text)]">
              Webhook details
            </h2>
            <p className={cn("mt-0.5 text-sm", MUTED)}>Paste both into Google Ads › Lead form › Lead delivery options › Webhook integration.</p>

            <CopyField label="Webhook URL" value={forms.webhookUrl} onCopy={() => void copy(forms.webhookUrl, "Webhook URL")} />

            {canManage ? (
              <CopyField
                label="Key"
                value={key && showKey ? key : "•".repeat(32)}
                mono
                onCopy={async () => void copy(await ensureKey(), "Key")}
                extra={
                  <button
                    type="button"
                    className="grid size-9 shrink-0 place-items-center rounded-lg text-[var(--ky-text-secondary)] hover:bg-[var(--ky-bg-surface-sunken)] hover:text-[var(--ky-text)]"
                    aria-label={showKey ? "Hide key" : "Show key"}
                    disabled={busy === "key"}
                    onClick={async () => {
                      if (showKey) return setShowKey(false);
                      if (await ensureKey()) setShowKey(true);
                    }}
                  >
                    {showKey ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
                  </button>
                }
              />
            ) : (
              <p className={cn("mt-4 text-sm", MUTED)}>Only admins can see the key.</p>
            )}

            {canManage && (
              <div className="mt-5 flex flex-wrap gap-2">
                <KyraButton variant="secondary" size="sm" onClick={() => setConfirm("rotate")}>
                  <KeyRound className="size-4" aria-hidden /> New key
                </KyraButton>
                <button type="button" className={WA_DANGER_SOFT} onClick={() => setConfirm("disable")}>
                  <Power className="size-4" aria-hidden /> Turn off
                </button>
              </div>
            )}
          </section>

          <section aria-labelledby="gl-activity" className={cn(WA_CARD, "p-5 sm:p-6")}>
            <h2 id="gl-activity" className="text-[15px] font-semibold text-[var(--ky-text)]">
              Activity
            </h2>
            <dl className="mt-4 space-y-4">
              <Stat icon={FlaskConical} label="Test from Google Ads">
                {forms.lastTest ? (
                  <span className="inline-flex items-center gap-1.5 text-[var(--ky-success)]">
                    <CheckCircle2 className="size-4" aria-hidden /> Test received {when(forms.lastTest.at)}
                  </span>
                ) : (
                  <span className={MUTED}>Not yet. Press "Send test data" in Google Ads.</span>
                )}
              </Stat>
              {forms.lastTest && forms.lastTest.fields.length > 0 && (
                <Stat icon={ClipboardList} label="Form questions">
                  <span className={MUTED}>{forms.lastTest.fields.join(", ")}</span>
                </Stat>
              )}
              <Stat icon={Users} label="Leads received">
                <span className="text-[var(--ky-text)]">{forms.leadCount.toLocaleString()}</span>
                {forms.lastLeadAt && <span className={MUTED}> · last {when(forms.lastLeadAt)}</span>}
              </Stat>
            </dl>
            {forms.leadCount > 0 && (
              <Link to={LEADS_PATHS.getList(String(accountId))} className="mt-4 inline-block text-sm font-medium text-[var(--ky-primary-text)] underline-offset-2 hover:underline">
                Open Leads Centre
              </Link>
            )}
          </section>
        </div>
      )}

      <section aria-labelledby="gl-steps" className={cn(WA_CARD, "mt-4 p-5 sm:p-6")}>
        <h2 id="gl-steps" className="text-[15px] font-semibold text-[var(--ky-text)]">
          How to set it up
        </h2>
        <p className={cn("mt-0.5 text-sm", MUTED)}>About 3 minutes per form. Each form needs the URL and key.</p>
        <ol className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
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
                <p className={cn("mt-0.5 text-sm leading-6", MUTED)}>{detail}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <Dialog open={confirm !== null} onOpenChange={(open) => !busy && !open && setConfirm(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{confirm === "rotate" ? "Make a new key?" : "Turn off Google Ads leads?"}</DialogTitle>
            <DialogDescription>
              {confirm === "rotate"
                ? "The current key stops working at once. Paste the new key into every Google Ads lead form, or their leads won't reach Kyra."
                : "Kyra stops accepting leads from your Google Ads lead forms. Leads already in Kyra stay. Turning on again gives a new key."}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <KyraButton variant="secondary" onClick={() => setConfirm(null)} disabled={busy !== null}>
              Cancel
            </KyraButton>
            {confirm === "rotate" ? (
              <KyraButton loading={busy === "rotate"} loadingText="Making key…" onClick={() => void rotate()}>
                Make new key
              </KyraButton>
            ) : (
              <KyraButton variant="danger-solid" loading={busy === "disable"} loadingText="Turning off…" onClick={() => void disable()}>
                Turn off
              </KyraButton>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function CopyField({ label, value, mono, onCopy, extra }: { label: string; value: string; mono?: boolean; onCopy: () => void; extra?: ReactNode }) {
  return (
    <div className="mt-4">
      <p className="text-xs font-medium text-[var(--ky-text-secondary)]">{label}</p>
      <div className="mt-1.5 flex items-center gap-1 rounded-xl border border-[var(--ky-border)] bg-[var(--ky-bg-surface-sunken)] py-1 pr-1 pl-3">
        <span className={cn("min-w-0 flex-1 truncate text-sm text-[var(--ky-text)]", mono && "font-mono")} title={value}>
          {value}
        </span>
        {extra}
        <button
          type="button"
          onClick={onCopy}
          aria-label={`Copy ${label.toLowerCase()}`}
          className="grid size-9 shrink-0 place-items-center rounded-lg text-[var(--ky-text-secondary)] hover:bg-[var(--ky-bg-surface)] hover:text-[var(--ky-text)]"
        >
          <Copy className="size-4" aria-hidden />
        </button>
      </div>
    </div>
  );
}

function Stat({ icon: Icon, label, children }: { icon: LucideIcon; label: string; children: ReactNode }) {
  return (
    <div className="flex gap-3">
      <Icon className="mt-0.5 size-4 shrink-0 text-[var(--ky-text-secondary)]" aria-hidden />
      <div className="min-w-0 text-sm">
        <dt className="font-medium text-[var(--ky-text)]">{label}</dt>
        <dd className="mt-0.5">{children}</dd>
      </div>
    </div>
  );
}
