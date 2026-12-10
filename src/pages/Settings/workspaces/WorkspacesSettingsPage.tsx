import { ArrowRight, Check, FolderKanban, Mail, Pencil, Plus, Trash2, TriangleAlert } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";

import { KyraButton, kyraButtonClass, kyraInputClass } from "@/components/kyra";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { WorkspaceQuota, useWorkspaceQuota } from "@/components/workspace/workspace-quota";
import { WORKSPACE_DIALOG, WorkspaceEditor, type TWorkspaceEditor } from "@/components/workspace/workspace-editor";
import { WORKSPACE_TILES, initials, planBadgeClass, workspaceMeta, type TWorkspaceSummary } from "@/components/workspace/workspace-display";
import { COOKIES_STORAGE } from "@/constants";
import { ACCOUNT_PATHS } from "@/constants/routes";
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


const ICON_BUTTON = kyraButtonClass({ variant: "ghost", size: "icon-sm", className: "text-[var(--ky-text-secondary)] hover:text-[var(--ky-text)]" });
const DIALOG = WORKSPACE_DIALOG;
const CARD = "flex flex-col rounded-2xl border border-[var(--ky-border)] bg-[var(--ky-bg-surface)] p-4";

const service = new AccountService();
const toast = new ToastMessageService();

export { validateWorkspace, workspaceErrorFor } from "@/components/workspace/workspace-editor";

export default function WorkspacesSettingsPage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const user = useAuthStore((s) => s.user);
  const currentId = useAuthStore((s) => s.accountId);
  const accounts = useAccountsStore((s) => s.accounts) as IAccount[];
  const [summaries, setSummaries] = useState<Record<string, TWorkspaceSummary>>({});
  const [status, setStatus] = useState<"loading" | "ready" | "error">(accounts.length ? "ready" : "loading");
  const [editor, setEditor] = useState<TWorkspaceEditor | null>(null);
  const [deleting, setDeleting] = useState<IAccount | null>(null);

  const quota = useWorkspaceQuota(accounts.length);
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
      if (can.create && !quota.atLimit) setEditor({ mode: "create" });
      params.delete("create");
      setParams(params, { replace: true });
    }
  }, [params, setParams, can.create, quota.atLimit]);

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
          <WorkspaceQuota quota={quota} className="mt-2" />
        </div>
        {can.create && status !== "error" && (
          <KyraButton onClick={() => setEditor({ mode: "create" })} disabled={quota.atLimit} title={quota.atLimit ? "Your plan's workspace limit is reached" : undefined}>
            <Plus className="size-4" aria-hidden /> Create workspace
          </KyraButton>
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
          <KyraButton variant="secondary" onClick={() => void load()} className="mt-5">
            Try again
          </KyraButton>
        </div>
      ) : sorted.length === 0 ? (
        <div className="mt-6 flex flex-col items-center rounded-2xl border border-dashed border-[var(--ky-border-strong,var(--ky-border))] bg-[var(--ky-bg-surface)] px-6 py-12 text-center">
          <span className="grid size-11 place-items-center rounded-xl bg-[var(--ky-primary-subtle)] text-[var(--ky-primary-text)]">
            <FolderKanban className="size-5" aria-hidden />
          </span>
          <p className="mt-4 text-base font-semibold text-[var(--ky-text)]">No workspaces yet</p>
          <p className="mt-1 text-sm text-[var(--ky-text-secondary)]">Create one to start capturing leads and conversations.</p>
          {can.create && (
            <KyraButton onClick={() => setEditor({ mode: "create" })} className="mt-5">
              <Plus className="size-4" aria-hidden /> Create workspace
            </KyraButton>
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
            <KyraButton variant="secondary" onClick={onClose}>
              Got it
            </KyraButton>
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
              <KyraButton variant="secondary" onClick={onClose} disabled={busy}>
                Keep workspace
              </KyraButton>
              <KyraButton type="submit" variant="danger-solid" disabled={!matches} loading={busy} loadingText="Deleting…">
                Delete workspace
              </KyraButton>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
