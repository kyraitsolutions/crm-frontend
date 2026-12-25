import { Check, Code2, Copy, Globe, LogOut, Mail, RefreshCw, Save } from "lucide-react";
import { useCallback, useEffect, useId, useMemo, useState, type ReactNode } from "react";
import { FaLinkedin } from "react-icons/fa";
import { useParams, useSearchParams } from "react-router-dom";

import { KyraButton, KyraSelectField, kyraInputClass } from "@/components/kyra";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { hasPermission, PERMISSIONS } from "@/rbac";
import { ToastMessageService } from "@/services";
import { useAccountAccessStore } from "@/stores/account-access.store";
import { alertManager } from "@/stores/alert.store";

import { careersApi, errorMessage, jobPageLink, useCareersSettingsStore, type TCareersSettings, type TLinkedinStatus, type TSettingsInput } from "./careers.api";
import { CARD, CareersGate, HINT, ListEditor, PageHeader, Pill } from "./careers-ui";

// Careers › Settings: application emails, the careers page on the workspace's website (and its
// API for the developer), and the LinkedIn connection used to post jobs.

const toast = new ToastMessageService();
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const URL_RE = /^https?:\/\/[^\s]+$/i;

export default function CareersSettingsPage() {
  return (
    <CareersGate>
      <SettingsForm />
    </CareersGate>
  );
}

function SettingsForm() {
  const { accountId = "" } = useParams();
  const permissions = useAccountAccessStore((state) => state.permissions);
  const canEdit = hasPermission(permissions, PERMISSIONS.CAREERS.EDIT);
  const [search, setSearch] = useSearchParams();

  const [saved, setSavedState] = useState<TCareersSettings | null>(null);
  const [error, setError] = useState<string | null>(null);

  /** Keep the shared copy (used by the job screens) in step. */
  const setSaved = useCallback(
    (doc: TCareersSettings) => {
      setSavedState(doc);
      useCareersSettingsStore.getState().put(accountId, doc);
    },
    [accountId],
  );

  const load = useCallback(async () => {
    setError(null);
    try {
      const res = await careersApi.settings(accountId);
      setSaved(res.doc);
    } catch (err) {
      setError(errorMessage(err, "Settings could not be loaded."));
    }
  }, [accountId, setSaved]);

  useEffect(() => {
    void load();
  }, [load]);

  // Back from LinkedIn: say how it went, then tidy the address bar.
  useEffect(() => {
    const result = search.get("linkedin");
    if (!result) return;
    if (result === "connected") toast.success("LinkedIn connected");
    else toast.error(`LinkedIn wasn't connected. ${(search.get("reason") || "Please try again.").slice(0, 200)}`);
    const next = new URLSearchParams(search);
    next.delete("linkedin");
    next.delete("reason");
    setSearch(next, { replace: true });
  }, [search, setSearch]);

  const save = useCallback(
    async (input: TSettingsInput, done = "Settings saved") => {
      const res = await careersApi.updateSettings(accountId, input);
      setSaved(res.doc);
      toast.success(done);
      return res.doc;
    },
    [accountId, setSaved],
  );

  return (
    <div className="min-w-0 space-y-6 px-4 py-5 sm:px-6">
      <PageHeader crumb="Careers" title="Settings" description="Where applications go, your careers page, and posting jobs on LinkedIn." />

      {error ? (
        <div className={`${CARD} p-6 text-sm text-[var(--ky-danger)]`}>
          {error}{" "}
          <button type="button" className="font-medium underline" onClick={() => void load()}>
            Try again
          </button>
        </div>
      ) : !saved ? (
        <div className="grid gap-6 xl:grid-cols-2">
          <Skeleton className="h-56 w-full rounded-2xl" />
          <Skeleton className="h-56 w-full rounded-2xl" />
        </div>
      ) : (
        // Two columns that stack on their own (no gaps from pairing cards of different heights):
        // who hears about applications and LinkedIn on the left, the website and its API on the right.
        <div className="grid items-start gap-6 xl:grid-cols-2">
          <div className="grid min-w-0 gap-6">
            <EmailsCard saved={saved} canEdit={canEdit} onSave={save} />
            {saved.linkedin && <LinkedinCard accountId={accountId} status={saved.linkedin} canEdit={canEdit} onChange={(linkedin) => setSaved({ ...saved, linkedin })} />}
          </div>
          <div className="grid min-w-0 gap-6">
            <WebsiteCard saved={saved} canEdit={canEdit} onSave={save} />
            <ApiCard saved={saved} />
          </div>
        </div>
      )}
    </div>
  );
}

type TSave = (input: TSettingsInput, done?: string) => Promise<TCareersSettings>;

function Card({ icon, title, description, aside, children, className }: { icon: ReactNode; title: string; description: ReactNode; aside?: ReactNode; children: ReactNode; className?: string }) {
  const titleId = useId();
  return (
    <section aria-labelledby={titleId} className={cn(CARD, "min-w-0 p-5 sm:p-6", className)}>
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[var(--ky-primary-subtle)] text-[var(--ky-primary-text)]">{icon}</span>
        <div className="min-w-0 flex-1">
          <h2 id={titleId} className="text-base font-semibold text-[var(--ky-text)]">
            {title}
          </h2>
          <p className={HINT}>{description}</p>
        </div>
        {aside}
      </div>
      <div className="mt-6">{children}</div>
    </section>
  );
}

// ── Application emails ──

function EmailsCard({ saved, canEdit, onSave }: { saved: TCareersSettings; canEdit: boolean; onSave: TSave }) {
  const [emails, setEmails] = useState<string[]>(saved.notifyEmails);
  const [saving, setSaving] = useState(false);
  const cleaned = useMemo(() => emails.map((e) => e.trim().toLowerCase()).filter(Boolean), [emails]);
  const invalid = cleaned.filter((e) => !EMAIL.test(e));
  const dirty = cleaned.join(",") !== saved.notifyEmails.join(",");

  const save = async () => {
    if (invalid.length) return;
    setSaving(true);
    try {
      const doc = await onSave({ notifyEmails: [...new Set(cleaned)] });
      setEmails(doc.notifyEmails);
    } catch (err) {
      toast.error(errorMessage(err, "Settings could not be saved."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card
      icon={<Mail className="size-5" aria-hidden />}
      title="Application emails"
      description="Each application is emailed to these addresses with the resume attached. Resumes aren't stored anywhere else, so keep the emails. The applicant's details also appear under Applications."
    >
      {canEdit ? (
        <ListEditor
          id="careers-notify-emails"
          label="Send applications to"
          hint={saved.defaultEmail ? `Leave empty to use the workspace email, ${saved.defaultEmail}. Press Enter to add another address.` : "Press Enter to add another address."}
          placeholder="hr@yourcompany.com"
          value={emails}
          onChange={setEmails}
        />
      ) : (
        <p className="text-sm text-[var(--ky-text)]">{saved.notifyEmails.length ? saved.notifyEmails.join(", ") : `${saved.defaultEmail || "No address"} (workspace email)`}</p>
      )}
      {invalid.length > 0 && (
        <p role="alert" className="mt-2 text-xs text-[var(--ky-danger)]">
          Check {invalid.length === 1 ? "this address" : "these addresses"}: {invalid.join(", ")}
        </p>
      )}
      {canEdit && (
        <div className="mt-6 flex justify-end">
          <KyraButton onClick={() => void save()} loading={saving} loadingText="Saving…" disabled={!dirty || invalid.length > 0}>
            <Save className="size-4" aria-hidden /> Save
          </KyraButton>
        </div>
      )}
    </Card>
  );
}

// ── Careers page on the website ──

function WebsiteCard({ saved, canEdit, onSave }: { saved: TCareersSettings; canEdit: boolean; onSave: TSave }) {
  const [url, setUrl] = useState(saved.careersPageUrl);
  const [saving, setSaving] = useState(false);
  const [toggling, setToggling] = useState(false);
  const trimmed = url.trim();
  const invalid = !!trimmed && !URL_RE.test(trimmed);
  const dirty = trimmed !== saved.careersPageUrl;
  const example = jobPageLink(trimmed && !invalid ? trimmed : "", "frontend-developer");

  const toggle = async (on: boolean) => {
    setToggling(true);
    try {
      await onSave({ websiteEnabled: on }, on ? "Jobs are shown on your website" : "Jobs are hidden from your website");
    } catch (err) {
      toast.error(errorMessage(err, "Couldn't change it."));
    } finally {
      setToggling(false);
    }
  };

  const save = async () => {
    if (invalid) return;
    setSaving(true);
    try {
      const doc = await onSave({ careersPageUrl: trimmed });
      setUrl(doc.careersPageUrl);
    } catch (err) {
      toast.error(errorMessage(err, "Settings could not be saved."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card
      icon={<Globe className="size-5" aria-hidden />}
      title="Careers page on your website"
      description="Open jobs and the application form, served to your website through the API below. Turn it off to hide every job from the website while you keep working on them here."
      aside={
        <label className="flex shrink-0 items-center gap-2 text-xs font-medium text-[var(--ky-text-secondary)]">
          <span>{saved.websiteEnabled ? "On" : "Off"}</span>
          <Switch
            checked={saved.websiteEnabled}
            disabled={!canEdit || toggling}
            onCheckedChange={(on) => void toggle(on)}
            aria-label="Show jobs on your website"
            className="data-[state=checked]:bg-[var(--ky-brand-solid)]"
          />
        </label>
      }
    >
      <div className="flex flex-col gap-1.5">
        <label htmlFor="careers-page-url" className="text-sm font-medium text-[var(--ky-text)]">
          Careers page address <span className="font-normal text-[var(--ky-text-secondary)]">(optional)</span>
        </label>
        <input
          id="careers-page-url"
          type="url"
          inputMode="url"
          placeholder="https://www.yourcompany.com/careers"
          value={url}
          disabled={!canEdit}
          onChange={(e) => setUrl(e.target.value)}
          aria-invalid={invalid || undefined}
          aria-describedby="careers-page-url-hint"
          className={kyraInputClass}
        />
        <p id="careers-page-url-hint" className={cn("text-xs leading-4", invalid ? "text-[var(--ky-danger)]" : "text-[var(--ky-text-secondary)]")}>
          {invalid
            ? "Start with https://"
            : example
              ? `A job's page will be ${example}. Use {slug} if the job's part goes somewhere else.`
              : "Used for “View on website” links and the link in LinkedIn posts."}
        </p>
      </div>
      {canEdit && (
        <div className="mt-6 flex justify-end">
          <KyraButton onClick={() => void save()} loading={saving} loadingText="Saving…" disabled={!dirty || invalid}>
            <Save className="size-4" aria-hidden /> Save
          </KyraButton>
        </div>
      )}
    </Card>
  );
}

// ── Website API (for whoever builds the website) ──

function ApiCard({ saved }: { saved: TCareersSettings }) {
  const api = saved.publicApi;
  const rows = [
    { method: "GET", label: "Open jobs", url: api.jobs },
    { method: "GET", label: "One job", url: api.job },
    { method: "POST", label: "Apply (form data, resume file)", url: api.apply },
  ];
  return (
    <Card
      icon={<Code2 className="size-5" aria-hidden />}
      title="Website API"
      description="Give these to whoever builds your website. They need no key and only show open jobs."
      aside={!saved.websiteEnabled ? <Pill tone="warning">Off</Pill> : undefined}
    >
      <ul className="space-y-3">
        {rows.map((row) => (
          <li key={row.label}>
            <p className="text-xs font-medium text-[var(--ky-text-secondary)]">{row.label}</p>
            <div className="mt-1 flex items-center gap-2 rounded-lg border border-[var(--ky-border)] bg-[var(--ky-bg-surface-sunken)] py-1.5 pl-3 pr-1.5">
              <span className={cn("shrink-0 text-[11px] font-bold", row.method === "POST" ? "text-[var(--ky-warning)]" : "text-[var(--ky-success)]")}>{row.method}</span>
              <code className="min-w-0 flex-1 truncate font-mono text-xs text-[var(--ky-text)]" title={row.url}>
                {row.url}
              </code>
              <CopyButton value={row.url} label={`Copy ${row.label} address`} />
            </div>
          </li>
        ))}
      </ul>
      <p className={cn(HINT, "mt-4")}>
        Apply fields: <code className="font-mono">job</code> (the job's slug; empty for a general application), <code className="font-mono">name</code>, <code className="font-mono">email</code>,{" "}
        <code className="font-mono">phone</code>, <code className="font-mono">resume</code> (PDF or Word, up to 5 MB) and <code className="font-mono">consent</code>.
      </p>
    </Card>
  );
}

function CopyButton({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      toast.error("Couldn't copy. Select the text and copy it instead.");
    }
  };
  return (
    <KyraButton type="button" variant="ghost" size="icon-sm" aria-label={label} onClick={() => void copy()}>
      {copied ? <Check className="size-4 text-[var(--ky-success)]" /> : <Copy className="size-4" />}
    </KyraButton>
  );
}

// ── LinkedIn ──

function LinkedinCard({ accountId, status, canEdit, onChange }: { accountId: string; status: TLinkedinStatus; canEdit: boolean; onChange: (status: TLinkedinStatus) => void }) {
  const [busy, setBusy] = useState<"connect" | "author" | null>(null);

  const connect = async () => {
    setBusy("connect");
    try {
      const res = await careersApi.linkedinConnect(accountId);
      if (res?.doc?.url) window.location.assign(res.doc.url);
      else setBusy(null);
    } catch (err) {
      toast.apiError(errorMessage(err, "Couldn't open LinkedIn."));
      setBusy(null);
    }
  };

  const setAuthor = async (author: string) => {
    if (author === status.author) return;
    setBusy("author");
    try {
      const res = await careersApi.linkedinAuthor(accountId, author);
      if (res?.doc) onChange(res.doc);
      toast.success("Saved");
    } catch (err) {
      toast.apiError(errorMessage(err, "Couldn't save."));
    } finally {
      setBusy(null);
    }
  };

  const disconnect = () =>
    alertManager.show({
      type: "warning",
      title: "Disconnect LinkedIn?",
      message: "Jobs can't be posted to LinkedIn from here until someone connects again. Posts already on LinkedIn stay there.",
      confirmText: "Disconnect",
      cancelText: "Cancel",
      onConfirm: async () => {
        try {
          const res = await careersApi.linkedinDisconnect(accountId);
          if (res?.doc) onChange(res.doc);
          toast.success("LinkedIn disconnected");
        } catch (err) {
          toast.apiError(errorMessage(err, "Couldn't disconnect."));
        }
      },
    });

  const expires = status.expiresAt ? new Date(status.expiresAt) : null;

  return (
    <Card
      icon={<FaLinkedin className="size-5 text-[#0A66C2] dark:text-[#4A9FE8]" aria-hidden />}
      title="LinkedIn"
      description="Connect a LinkedIn account to post jobs from here, as your profile or a company Page you manage."
      aside={status.connected ? <Pill tone={status.expired ? "warning" : "success"}>{status.expired ? "Reconnect" : "Connected"}</Pill> : undefined}
    >
      {!status.configured ? (
        <p className="rounded-lg bg-[var(--ky-bg-surface-sunken)] px-3 py-2.5 text-sm text-[var(--ky-text-secondary)]">LinkedIn isn't set up for Kyra yet. Ask Kyra support to turn it on.</p>
      ) : !status.connected ? (
        canEdit ? (
          <KyraButton onClick={() => void connect()} loading={busy === "connect"} loadingText="Opening LinkedIn…">
            <FaLinkedin className="size-4" aria-hidden /> Connect LinkedIn
          </KyraButton>
        ) : (
          <p className="text-sm text-[var(--ky-text-secondary)]">Not connected.</p>
        )
      ) : (
        <div className="space-y-5">
          <div className="flex items-center gap-3">
            {status.member?.picture ? (
              <img src={status.member.picture} alt="" className="size-10 rounded-full object-cover" referrerPolicy="no-referrer" />
            ) : (
              <span className="grid size-10 place-items-center rounded-full bg-[var(--ky-bg-surface-sunken)] text-sm font-semibold text-[var(--ky-text)]">{(status.member?.name || "?").slice(0, 1)}</span>
            )}
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-[var(--ky-text)]">{status.member?.name || "LinkedIn member"}</p>
              <p className="truncate text-xs text-[var(--ky-text-secondary)]">
                {[status.member?.email, expires ? (status.expired ? "sign-in has run out" : `sign-in lasts until ${expires.toLocaleDateString()}`) : ""].filter(Boolean).join(" · ")}
              </p>
            </div>
          </div>

          {status.authors.length > 1 && (
            <KyraSelectField
              id="linkedin-default-author"
              label="Post as"
              hint="The default for new posts; you can change it on each post."
              value={status.author}
              disabled={!canEdit || busy === "author"}
              onValueChange={(v) => void setAuthor(v)}
              options={status.authors.map((a) => ({ value: a.urn, label: a.kind === "organization" ? `${a.name} (company Page)` : a.name }))}
            />
          )}
          {!status.orgPosting && <p className={HINT}>Posts go out on your own profile. Company Pages need extra approval on Kyra's LinkedIn app.</p>}

          {canEdit && (
            <div className="flex flex-wrap justify-end gap-2">
              <KyraButton variant="ghost" onClick={disconnect}>
                <LogOut className="size-4" aria-hidden /> Disconnect
              </KyraButton>
              <KyraButton variant={status.expired ? "primary" : "secondary"} onClick={() => void connect()} loading={busy === "connect"} loadingText="Opening LinkedIn…">
                <RefreshCw className="size-4" aria-hidden /> Reconnect
              </KyraButton>
            </div>
          )}
        </div>
      )}
    </Card>
  );
}
