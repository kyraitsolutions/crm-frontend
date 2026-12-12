import { ArrowRight, BarChart3, Building2, MessageSquareText, Plus, UserPlus, type LucideIcon } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";

import { KyraButton } from "@/components/kyra";
import { WorkspaceEditor } from "@/components/workspace/workspace-editor";
import { WorkspaceQuota, useWorkspaceQuota } from "@/components/workspace/workspace-quota";
import { Skeleton } from "@/components/ui/skeleton";
import { COOKIES_STORAGE } from "@/constants";
import { ACCOUNT_PATHS } from "@/constants/routes";
import { cn } from "@/lib/utils";
import { AccountService } from "@/services/account.service";
import { AuthStoreManager, useAuthStore } from "@/stores";
import { AccountsStoreManager, useAccountsStore } from "@/stores/accounts.store";
import { hasPermission } from "@/rbac";
import { ToastMessageService } from "@/services";
import type { IAccount } from "@/types/accounts.type";
import { CookieUtils } from "@/utils/cookie-storage.utils";
import { WORKSPACE_TILES as TILES, initials, planBadgeClass, workspaceMeta, type TWorkspaceSummary } from "@/components/workspace/workspace-display";

// Workspace picker (Figma N1 "01 · Workspace picker", hover "02"): shown at /dashboard when no
// workspace is open yet. Cards with members, plan and last activity; shortcuts into a module.

export { activeLabel, initials, type TWorkspaceSummary } from "@/components/workspace/workspace-display";

const MODULES: { id: string; label: string; hint: string; icon: LucideIcon; path: string }[] = [
  { id: "inbox", label: "Inbox", hint: "Open customer conversations", icon: MessageSquareText, path: "/live-chat" },
  { id: "leads", label: "Leads Centre", hint: "View and organize leads", icon: UserPlus, path: "/leads" },
  { id: "campaigns", label: "Campaigns", hint: "View marketing campaigns", icon: BarChart3, path: "/broadcast/whatsapp/campaigns" },
];

const CARD =
  "rounded-2xl border border-[var(--ky-border)] bg-[var(--ky-bg-surface)] outline-none transition-colors hover:border-[var(--ky-primary)] hover:bg-[var(--ky-primary-subtle)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]";

const DashboardHomePage = () => {
  const navigate = useNavigate();
  const { user } = useAuthStore((state) => state);
  const accounts = useAccountsStore((state) => state.accounts) as IAccount[];
  const [summaries, setSummaries] = useState<Record<string, TWorkspaceSummary>>({});
  const [loaded, setLoaded] = useState(accounts.length > 0);
  const [creating, setCreating] = useState(false);
  const firstName = user?.userProfile?.firstName || user?.firstName || "";

  // The list comes from the app layout; the card details (members, plan, activity) from one call.
  useEffect(() => {
    let live = true;
    new AccountService()
      .getWorkspaceSummaries()
      .then((res) => {
        if (!live) return;
        const docs = (res?.data?.docs ?? []) as TWorkspaceSummary[];
        setSummaries(Object.fromEntries(docs.map((d) => [d.id, d])));
      })
      .catch(() => undefined)
      .finally(() => live && setLoaded(true));
    return () => {
      live = false;
    };
  }, []);

  // Shortcuts open the workspace used most recently.
  const recent = useMemo(() => {
    const list = [...accounts];
    list.sort((a, b) => String(summaries[b.id]?.lastActiveAt ?? "").localeCompare(String(summaries[a.id]?.lastActiveAt ?? "")));
    return list[0];
  }, [accounts, summaries]);

  const open = (account: IAccount, path = "") => {
    if (!account?.id) return;
    const auth = new AuthStoreManager();
    if (user) auth.setUser({ ...user, account: { ...account, selectedAccount: account.accountName, isAccountSelected: true } });
    auth.setAccountName(account.accountName);
    auth.setAccountId(account.id);
    CookieUtils.setItem(COOKIES_STORAGE.accountId, account.id);
    navigate(`${ACCOUNT_PATHS.byId(account.id)}${path}`);
  };

  // Create opens a dialog right here: Settings isn't usable until a workspace is chosen.
  const canCreate = hasPermission(user?.permissions, "accounts.create");
  const quota = useWorkspaceQuota(accounts.length);
  const created = (account: IAccount) => {
    new AccountsStoreManager().setAccountTop(account);
    new ToastMessageService().success(`${account.accountName} created`);
    setCreating(false);
  };
  const createLink = canCreate ? (
    <div className="flex flex-col items-start gap-2">
      <KyraButton variant="secondary" onClick={() => setCreating(true)} disabled={quota.atLimit}>
        <Plus aria-hidden /> Create workspace
      </KyraButton>
      <WorkspaceQuota quota={quota} />
    </div>
  ) : null;

  return (
    <div className="mx-auto w-full max-w-[1072px] px-6 py-10 sm:py-14">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--ky-primary-text)]">Workspaces</p>
      <h1 className="mt-2 text-[26px] font-semibold leading-tight text-[var(--ky-text)] sm:text-[32px]">{firstName ? `Welcome back, ${firstName}` : "Welcome to Kyra"}</h1>
      <p className="mt-2 text-sm text-[var(--ky-text-secondary)]">{accounts.length ? "Choose a workspace to continue." : "Create a workspace to start capturing leads and conversations."}</p>

      {!loaded && accounts.length === 0 ? (
        <div className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-3" aria-busy="true" aria-label="Loading workspaces">
          {[0, 1, 2].map((i) => (
            <div key={i} className="rounded-2xl border border-[var(--ky-border)] bg-[var(--ky-bg-surface)] p-4">
              <Skeleton className="size-10 rounded-xl" />
              <Skeleton className="mt-5 h-4 w-36" />
              <Skeleton className="mt-3 h-3 w-44" />
              <Skeleton className="mt-5 h-3 w-28" />
            </div>
          ))}
        </div>
      ) : accounts.length === 0 ? (
        <div className="mt-8 flex flex-col items-center rounded-2xl border border-dashed border-[var(--ky-border-strong,var(--ky-border))] bg-[var(--ky-bg-surface)] px-6 py-10 text-center">
          <span className="grid size-11 place-items-center rounded-xl bg-[var(--ky-primary-subtle)] text-[var(--ky-primary-text)]" aria-hidden>
            <Building2 className="size-5" />
          </span>
          <p className="mt-4 text-base font-semibold text-[var(--ky-text)]">No workspace yet</p>
          <p className="mt-1 text-sm text-[var(--ky-text-secondary)]">A workspace holds your leads, chats and campaigns.</p>
          <div className="mt-4">{createLink}</div>
        </div>
      ) : (
        <>
          <ul className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-3" aria-label="Your workspaces">
            {accounts.map((account, i) => {
              const s = summaries[account.id];
              const plan = s?.plan;
              const meta = workspaceMeta(s);
              return (
                <li key={account.id}>
                  <button type="button" onClick={() => open(account)} className={cn(CARD, "group block w-full p-4 text-left")} aria-label={`Open ${account.accountName}`}>
                    <span className="flex items-start justify-between gap-3">
                      <span className={cn("grid size-10 place-items-center rounded-xl text-sm font-medium", TILES[i % TILES.length])} aria-hidden>
                        {initials(account.accountName || "")}
                      </span>
                      {plan && (
                        <span
                          className={planBadgeClass(plan)}
                        >
                          {plan}
                        </span>
                      )}
                    </span>
                    <span className="mt-4 block truncate text-base font-semibold capitalize text-[var(--ky-text)]">{account.accountName}</span>
                    <span className="mt-2 block min-h-[18px] text-xs text-[var(--ky-text-secondary)]">
                      {s ? meta.join("  ·  ") : loaded ? account.email : <span className="inline-block h-3 w-40 animate-pulse rounded-md bg-[var(--ky-bg-surface-sunken)]" aria-hidden />}
                    </span>
                    <span className="mt-4 inline-flex items-center gap-2 text-sm font-medium text-[var(--ky-primary-text)]">
                      Open workspace <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>

          <div className="mt-8">{createLink}</div>

          {recent && (
            <section aria-labelledby="jump-title" className="mt-8 border-t border-[var(--ky-border)] pt-8">
              <h2 id="jump-title" className="text-xl font-semibold text-[var(--ky-text)]">
                Jump to a module
              </h2>
              <p className="mt-2 text-sm text-[var(--ky-text-secondary)]">Shortcuts for {recent.accountName}.</p>
              <ul className="mt-4 grid gap-4 md:grid-cols-3">
                {MODULES.map((m) => (
                  <li key={m.id}>
                    <button type="button" onClick={() => open(recent, m.path)} className={cn(CARD, "flex w-full items-center gap-3 p-4 text-left")}>
                      <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-[var(--ky-primary-subtle)] text-[var(--ky-primary-text)]" aria-hidden>
                        <m.icon className="size-4" />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-sm font-medium text-[var(--ky-text)]">{m.label}</span>
                        <span className="mt-0.5 block truncate text-xs text-[var(--ky-text-secondary)]">{m.hint}</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
      <WorkspaceEditor editor={creating ? { mode: "create" } : null} onClose={() => setCreating(false)} onSaved={created} />
    </div>
  );
};

export default DashboardHomePage;
