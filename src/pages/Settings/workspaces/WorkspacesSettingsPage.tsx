import { ArrowRight, Check, FolderKanban, Loader2, Mail, Pencil, Plus, Trash2, TriangleAlert } from "lucide-react";
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";

import { kyraInputClass } from "@/components/kyra";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { WORKSPACE_TILES, initials, planBadgeClass, workspaceMeta, type TWorkspaceSummary } from "@/components/workspace/workspace-display";
import { COOKIES_STORAGE } from "@/constants";
import { ACCOUNT_PATHS, ROUTES } from "@/constants/routes";
import { cn } from "@/lib/utils";
import { hasPermission } from "@/rbac";
import { ToastMessageService } from "@/services";
import { AccountService } from "@/services/account.service";
import { AuthStoreManager, useAuthStore } from "@/stores";
import { AccountsStoreManager, useAccountsStore } from "@/stores/accounts.store";
import type { ApiError } from "@/types";
import type { IAccount } from "@/types/accounts.type";
import { CookieUtils } from "@/utils/cookie-storage.utils";

// Settings › Workspaces: same cards as the workspace picker (Figma N1 01/02), inside Settings.
// Create, rename / change email, open, delete (type the name to confirm). The workspace you are
// in and the organisation's last workspace can't be deleted (the server refuses both as well).

const NAME_MAX = 60;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const BUTTON =
  "inline-flex h-10 items-center justify-center gap-2 rounded-xl px-4 text-sm font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)] disabled:cursor-not-allowed disabled:opacity-50";
const PRIMARY = cn(BUTTON, "bg-[var(--ky-brand-solid)] text-[var(--ky-brand-on-solid)] hover:bg-[var(--ky-primary-hover)]");
const OUTLINE = cn(BUTTON, "border border-[var(--ky-border-strong,var(--ky-border))] bg-[var(--ky-bg-surface)] text-[var(--ky-text)] hover:bg-[var(--ky-bg-surface-sunken)]");
const DANGER = cn(BUTTON, "bg-[var(--ky-danger)] text-white hover:opacity-90");
const ICON_BUTTON =
  "grid size-9 place-items-center rounded-lg text-[var(--ky-text-secondary)] outline-none transition-colors hover:bg-[var(--ky-bg-surface-sunken)] hover:text-[var(--ky-text)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]";
// The shared dialog uses the legacy --background, which stays white in dark mode: use Kyra surface tokens.
const DIALOG = "border-[var(--ky-border)] bg-[var(--ky-bg-surface)] text-[var(--ky-text)] sm:max-w-md [&_[data-slot=dialog-description]]:text-[var(--ky-text-secondary)]";
const CARD = "flex flex-col rounded-2xl border border-[var(--ky-border)] bg-[var(--ky-bg-surface)] p-4";

type TForm = { accountName: string; email: string };
type TErrors = Partial<Record<keyof TForm | "form", string>>;
type TEditor = { mode: "create" } | { mode: "edit"; account: IAccount };

export function validateWorkspace(form: TForm): TErrors {
  const errors: TErrors = {};
  const name = form.accountName.trim();
  if (name.length < 2) errors.accountName = "Enter a workspace name (at least 2 characters).";
  else if (name.length > NAME_MAX) errors.accountName = `Keep the name under ${NAME_MAX} characters.`;
  if (!EMAIL_RE.test(form.email.trim())) errors.email = "Enter a valid email address.";
  return errors;
}

/** Server error → which field it belongs to. */
export function workspaceErrorFor(error: ApiError | undefined): TErrors {
  if (error?.code === "WORKSPACE_EMAIL_TAKEN") return { email: error.message || "A workspace already uses this email." };
  if (error?.code === "WORKSPACE_INVALID") return /email/i.test(error.message) ? { email: error.message } : { accountName: error.message };
  if (error?.status === 403) return { form: error.message || "Your plan's workspace limit is reached." };
  return { form: error?.message || "Couldn't save. Check your connection and try again." };
}

const service = new AccountService();
const toast = new ToastMessageService();

export default function WorkspacesSettingsPage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const user = useAuthStore((s) => s.user);
  const currentId = useAuthStore((s) => s.accountId);
  const accounts = useAccountsStore((s) => s.accounts) as IAccount[];
  const [summaries, setSummaries] = useState<Record<string, TWorkspaceSummary>>({});
  const [status, setStatus] = useState<"loading" | "ready" | "error">(accounts.length ? "ready" : "loading");
  const [editor, setEditor] = useState<TEditor | null>(null);
  const [deleting, setDeleting] = useState<IAccount | null>(null);

  const can = {
    create: hasPermission(user?.permissions, "accounts.create"),
    edit: hasPermission(user?.permissions, "accounts.edit"),
    delete: hasPermission(user?.permissions, "accounts.delete"),
  };

  const load = useCallback(async () => {
    setStatus((s) => (s === "error" ? "loading" : s));
    const [list, details] = await Promise.allSettled([service.getAccounts(), service.getWorkspaceSummaries()]);
    if (list.status === "fulfilled") new AccountsStoreManager().setAccounts(((list.value?.data as { docs?: IAccount[] })?.docs ?? []) as IAccount[]);
    if (details.status === "fulfilled") {
      const docs = ((details.value?.data as { docs?: TWorkspaceSummary[] })?.docs ?? []) as TWorkspaceSummary[];
      setSummaries(Object.fromEntries(docs.map((d) => [d.id, d])));
    }
    setStatus(list.status === "fulfilled" ? "ready" : "error");
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  // The picker's "Create workspace" opens here with ?create=1.
  useEffect(() => {
    if (params.get("create") === "1") {
      if (can.create) setEditor({ mode: "create" });
      params.delete("create");
      setParams(params, { replace: true });
    }
  }, [params, setParams, can.create]);

  // The workspace you're in first, then by name.
  const sorted = useMemo(
    () => [...accounts].sort((a, b) => Number(b.id === currentId) - Number(a.id === currentId) || a.accountName.localeCompare(b.accountName)),
    [accounts, currentId],
  );

  const open = (account: IAccount) => {
    const auth = new AuthStoreManager();
    if (user) auth.setUser({ ...user, account: { ...account, selectedAccount: account.accountName, isAccountSelected: true } });
    auth.setAccountName(account.accountName);
    auth.setAccountId(account.id);
    CookieUtils.setItem(COOKIES_STORAGE.accountId, account.id);
    navigate(ACCOUNT_PATHS.byId(account.id));
  };

  const saved = (account: IAccount, created: boolean) => {
    const store = new AccountsStoreManager();
    if (created) store.setAccountTop(account);
    else store.updateAccount(account);
    if (!created && account.id === currentId) new AuthStoreManager().setAccountName(account.accountName);
    toast.success(created ? `${account.accountName} created` : "Workspace updated");
    setEditor(null);
    void load();
  };

  const removed = (account: IAccount) => {
    new AccountsStoreManager().deleteAccount(account.id);
    toast.success(`${account.accountName} deleted`);
    setDeleting(null);
  };

  return (
    <div className="mx-auto w-full max-w-6xl pb-4">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ky-primary-text)]">Settings</p>
          <h1 className="mt-1 text-xl font-semibold text-[var(--ky-text)]">Workspaces</h1>
          <p className="mt-1 text-sm text-[var(--ky-text-secondary)]">Each workspace has its own leads, inbox, channels and team.</p>
        </div>
        {can.create && status !== "error" && (
          <button type="button" onClick={() => setEditor({ mode: "create" })} className={PRIMARY}>
            <Plus className="size-4" aria-hidden /> Create workspace
          </button>
        )}
      </div>

      {status === "loading" ? (
        <ul className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3" aria-busy="true" aria-label="Loading workspaces">
          {[0, 1, 2].map((i) => (
            <li key={i} className={cn(CARD, "h-[188px] gap-3")}>
              <span className="size-10 animate-pulse rounded-xl bg-[var(--ky-bg-surface-sunken)]" />
              <span className="mt-2 h-4 w-40 animate-pulse rounded-md bg-[var(--ky-bg-surface-sunken)]" />
              <span className="h-3 w-52 animate-pulse rounded-md bg-[var(--ky-bg-surface-sunken)]" />
            </li>
          ))}
        </ul>
      ) : status === "error" ? (
        <div role="alert" className="mt-6 flex flex-col items-center rounded-2xl border border-[var(--ky-border)] bg-[var(--ky-bg-surface)] px-6 py-12 text-center">
          <span className="grid size-11 place-items-center rounded-xl bg-[var(--ky-warning-bg)] text-[var(--ky-warning)]">
            <TriangleAlert className="size-5" aria-hidden />
          </span>
          <p className="mt-4 text-base font-semibold text-[var(--ky-text)]">Couldn't load your workspaces</p>
          <p className="mt-1 text-sm text-[var(--ky-text-secondary)]">Check your connection and try again.</p>
          <button type="button" onClick={() => void load()} className={cn(OUTLINE, "mt-5")}>
            Try again
          </button>
        </div>
      ) : sorted.length === 0 ? (
        <div className="mt-6 flex flex-col items-center rounded-2xl border border-dashed border-[var(--ky-border-strong,var(--ky-border))] bg-[var(--ky-bg-surface)] px-6 py-12 text-center">
          <span className="grid size-11 place-items-center rounded-xl bg-[var(--ky-primary-subtle)] text-[var(--ky-primary-text)]">
            <FolderKanban className="size-5" aria-hidden />
          </span>
          <p className="mt-4 text-base font-semibold text-[var(--ky-text)]">No workspaces yet</p>
          <p className="mt-1 text-sm text-[var(--ky-text-secondary)]">Create one to start capturing leads and conversations.</p>
          {can.create && (
            <button type="button" onClick={() => setEditor({ mode: "create" })} className={cn(PRIMARY, "mt-5")}>
              <Plus className="size-4" aria-hidden /> Create workspace
            </button>
          )}
        </div>
      ) : (
        <ul className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3" aria-label="Workspaces">
          {sorted.map((account, i) => {
            const s = summaries[account.id];
            const current = account.id === currentId;
            const meta = workspaceMeta(s);
            return (
              <li key={account.id} className={cn(CARD, current && "border-[var(--ky-primary)] ring-1 ring-[var(--ky-primary)]")} aria-current={current || undefined}>
                <div className="flex items-start justify-between gap-3">
                  <span className={cn("grid size-10 shrink-0 place-items-center rounded-xl text-sm font-medium", WORKSPACE_TILES[i % WORKSPACE_TILES.length])} aria-hidden>
                    {initials(account.accountName || "")}
                  </span>
                  <span className="flex flex-wrap justify-end gap-1.5">
                    {current && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[var(--ky-primary-subtle)] px-3 py-1 text-xs font-medium text-[var(--ky-primary-text)]">
                        <Check className="size-3.5" aria-hidden /> Current
                      </span>
                    )}
                    {s?.plan && <span className={planBadgeClass(s.plan)}>{s.plan}</span>}
                  </span>
                </div>
                <p className="mt-4 truncate text-base font-semibold capitalize text-[var(--ky-text)]" title={account.accountName}>
                  {account.accountName}
                </p>
                <p className="mt-1 flex min-w-0 items-center gap-1.5 text-xs text-[var(--ky-text-secondary)]">
                  <Mail className="size-3.5 shrink-0" aria-hidden />
                  <span className="truncate">{account.email}</span>
                </p>
                <p className="mt-1 min-h-[18px] text-xs text-[var(--ky-text-secondary)]">{meta.join("  ·  ")}</p>

                <div className="mt-4 flex items-center justify-between gap-2 border-t border-[var(--ky-border)] pt-3">
                  {current ? (
                    <span className="text-sm text-[var(--ky-text-secondary)]">You're here</span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => open(account)}
                      className="inline-flex items-center gap-2 rounded-md text-sm font-medium text-[var(--ky-primary-text)] outline-none hover:underline focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]"
                      aria-label={`Open ${account.accountName}`}
                    >
                      Open workspace <ArrowRight className="size-4" aria-hidden />
                    </button>
                  )}
                  <span className="flex items-center gap-1">
                    {can.edit && (
                      <button type="button" onClick={() => setEditor({ mode: "edit", account })} className={ICON_BUTTON} aria-label={`Edit ${account.accountName}`} title="Edit">
                        <Pencil className="size-4" aria-hidden />
                      </button>
                    )}
                    {can.delete && (
                      <button
                        type="button"
                        onClick={() => setDeleting(account)}
                        className={cn(ICON_BUTTON, "hover:bg-[var(--ky-danger-bg)] hover:text-[var(--ky-danger)]")}
                        aria-label={`Delete ${account.accountName}`}
                        title="Delete"
                      >
                        <Trash2 className="size-4" aria-hidden />
                      </button>
                    )}
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <WorkspaceEditor editor={editor} onClose={() => setEditor(null)} onSaved={saved} />
      <DeleteWorkspace account={deleting} isCurrent={deleting?.id === currentId} isLast={accounts.length <= 1} onClose={() => setDeleting(null)} onDeleted={removed} />
    </div>
  );
}

function FieldError({ id, text }: { id: string; text?: string }) {
  return text ? (
    <p id={id} className="mt-1.5 text-xs text-[var(--ky-danger)]">
      {text}
    </p>
  ) : null;
}

function WorkspaceEditor({ editor, onClose, onSaved }: { editor: TEditor | null; onClose: () => void; onSaved: (account: IAccount, created: boolean) => void }) {
  const editing = editor?.mode === "edit" ? editor.account : null;
  const [form, setForm] = useState<TForm>({ accountName: "", email: "" });
  const [errors, setErrors] = useState<TErrors>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!editor) return;
    setForm({ accountName: editing?.accountName ?? "", email: editing?.email ?? "" });
    setErrors({});
  }, [editor, editing]);

  const unchanged = !!editing && form.accountName.trim() === editing.accountName && form.email.trim().toLowerCase() === editing.email.toLowerCase();

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const found = validateWorkspace(form);
    setErrors(found);
    if (Object.keys(found).length) {
      document.getElementById(found.accountName ? "workspace-name" : "workspace-email")?.focus();
      return;
    }
    setSaving(true);
    const body = { accountName: form.accountName.trim(), email: form.email.trim().toLowerCase() };
    try {
      if (editing) {
        const res = await service.updateAccount(editing.id, body);
        onSaved({ ...editing, ...body, ...((res?.data as { doc?: IAccount })?.doc ?? {}) }, false);
      } else {
        const res = await service.createAccount(body);
        const doc = (res?.data as { doc?: Partial<IAccount> })?.doc ?? {};
        onSaved({ status: "active", createdAt: new Date().toISOString(), ...body, ...doc, id: String(doc.id ?? "") } as IAccount, true);
      }
    } catch (error) {
      setErrors(workspaceErrorFor(error as ApiError));
    } finally {
      setSaving(false);
    }
  };

  const set = (key: keyof TForm) => (value: string) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined, form: undefined }));
  };

  return (
    <Dialog open={!!editor} onOpenChange={(next) => !next && !saving && onClose()}>
      <DialogContent className={DIALOG}>
        <DialogHeader>
          <DialogTitle>{editing ? "Edit workspace" : "Create workspace"}</DialogTitle>
          <DialogDescription>{editing ? "Change the name or the contact email." : "A new workspace starts empty: its own leads, inbox and channels."}</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} noValidate className="grid gap-4">
          <div>
            <label htmlFor="workspace-name" className="text-xs font-medium text-[var(--ky-text-secondary)]">
              Workspace name
            </label>
            <input
              id="workspace-name"
              value={form.accountName}
              onChange={(e) => set("accountName")(e.target.value)}
              maxLength={NAME_MAX + 10}
              autoFocus
              placeholder="e.g. Northstar Sales"
              aria-invalid={!!errors.accountName}
              aria-describedby={errors.accountName ? "workspace-name-error" : undefined}
              className={cn(kyraInputClass, "mt-1.5")}
            />
            <FieldError id="workspace-name-error" text={errors.accountName} />
          </div>
          <div>
            <label htmlFor="workspace-email" className="text-xs font-medium text-[var(--ky-text-secondary)]">
              Workspace email
            </label>
            <input
              id="workspace-email"
              type="email"
              inputMode="email"
              autoComplete="off"
              value={form.email}
              onChange={(e) => set("email")(e.target.value)}
              placeholder="sales@company.com"
              aria-invalid={!!errors.email}
              aria-describedby={errors.email ? "workspace-email-error" : "workspace-email-hint"}
              className={cn(kyraInputClass, "mt-1.5")}
            />
            {errors.email ? (
              <FieldError id="workspace-email-error" text={errors.email} />
            ) : (
              <p id="workspace-email-hint" className="mt-1.5 text-xs text-[var(--ky-text-secondary)]">
                Each workspace needs its own email.
              </p>
            )}
          </div>
          {errors.form && (
            <div role="alert" className="rounded-xl bg-[var(--ky-danger-bg)] px-3 py-2.5 text-sm text-[var(--ky-danger)]">
              {errors.form}
              {/limit/i.test(errors.form) && (
                <>
                  {" "}
                  <Link to={`${ROUTES.DASHBOARD}/settings/my-plan`} className="font-medium underline">
                    See your plan
                  </Link>
                </>
              )}
            </div>
          )}
          <DialogFooter className="mt-1 gap-2">
            <button type="button" onClick={onClose} disabled={saving} className={OUTLINE}>
              Cancel
            </button>
            <button type="submit" disabled={saving || unchanged} className={PRIMARY}>
              {saving && <Loader2 className="size-4 animate-spin" aria-hidden />}
              {editing ? (saving ? "Saving…" : "Save changes") : saving ? "Creating…" : "Create workspace"}
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function DeleteWorkspace({
  account,
  isCurrent,
  isLast,
  onClose,
  onDeleted,
}: {
  account: IAccount | null;
  isCurrent: boolean;
  isLast: boolean;
  onClose: () => void;
  onDeleted: (account: IAccount) => void;
}) {
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setTyped("");
    setError("");
  }, [account]);

  const blocked = isLast ? "This is your only workspace, so it can't be deleted." : isCurrent ? "You're in this workspace. Open another workspace first, then delete this one." : "";
  const matches = !!account && typed.trim().toLowerCase() === account.accountName.trim().toLowerCase();

  const confirm = async () => {
    if (!account || !matches) return;
    setBusy(true);
    setError("");
    try {
      await service.deleteAccount(account.id);
      onDeleted(account);
    } catch (e) {
      setError((e as ApiError)?.message || "Couldn't delete the workspace. Try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={!!account} onOpenChange={(next) => !next && !busy && onClose()}>
      <DialogContent className={DIALOG}>
        <DialogHeader>
          <DialogTitle>Delete {account?.accountName}?</DialogTitle>
          <DialogDescription>
            {blocked || "The workspace is removed for everyone and members lose access to it. This can't be undone."}
          </DialogDescription>
        </DialogHeader>
        {blocked ? (
          <DialogFooter>
            <button type="button" onClick={onClose} className={OUTLINE}>
              Got it
            </button>
          </DialogFooter>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void confirm();
            }}
            className="grid gap-4"
          >
            <div>
              <label htmlFor="workspace-delete-confirm" className="text-xs font-medium text-[var(--ky-text-secondary)]">
                Type <span className="font-semibold text-[var(--ky-text)]">{account?.accountName}</span> to confirm
              </label>
              <input id="workspace-delete-confirm" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" autoFocus className={cn(kyraInputClass, "mt-1.5")} />
            </div>
            {error && (
              <p role="alert" className="rounded-xl bg-[var(--ky-danger-bg)] px-3 py-2.5 text-sm text-[var(--ky-danger)]">
                {error}
              </p>
            )}
            <DialogFooter className="gap-2">
              <button type="button" onClick={onClose} disabled={busy} className={OUTLINE}>
                Keep workspace
              </button>
              <button type="submit" disabled={!matches || busy} className={DANGER}>
                {busy && <Loader2 className="size-4 animate-spin" aria-hidden />}
                {busy ? "Deleting…" : "Delete workspace"}
              </button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
