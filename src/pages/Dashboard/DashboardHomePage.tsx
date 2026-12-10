import { ArrowRight, BarChart3, Building2, MessageSquareText, Plus, UserPlus, type LucideIcon } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import { Skeleton } from "@/components/ui/skeleton";
import { COOKIES_STORAGE } from "@/constants";
import { ACCOUNT_PATHS, ROUTES } from "@/constants/routes";
import { cn } from "@/lib/utils";
import { AccountService } from "@/services/account.service";
import { AuthStoreManager, useAuthStore } from "@/stores";
import { useAccountsStore } from "@/stores/accounts.store";
import type { IAccount } from "@/types/accounts.type";
import { CookieUtils } from "@/utils/cookie-storage.utils";

// Workspace picker (Figma N1 "01 · Workspace picker", hover "02"): shown at /dashboard when no
// workspace is open yet. Cards with members, plan and last activity; shortcuts into a module.

export type TWorkspaceSummary = { id: string; memberCount: number; plan: string | null; lastActiveAt: string | null };

const TILES = [
  "bg-[var(--ky-primary-subtle)] text-[var(--ky-primary-text)]",
  "bg-[var(--ky-info-bg)] text-[var(--ky-info)]",
  "bg-[color-mix(in_oklab,#7c3aed_12%,var(--ky-bg-surface))] text-[#7c3aed] dark:text-[#a78bfa]",
];

export const initials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w.charAt(0).toUpperCase())
    .join("") || "W";

/** "Active today", "Active yesterday", "Active 3 days ago", "Active 2 months ago". */
export function activeLabel(iso: string | null | undefined, now = new Date()) {
  if (!iso) return null;
  const then = new Date(iso);
  if (Number.isNaN(then.getTime())) return null;
  const day = (d: Date) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  const days = Math.max(0, Math.round((day(now) - day(then)) / 86_400_000));
  if (days === 0) return "Active today";
  if (days === 1) return "Active yesterday";
  if (days < 30) return `Active ${days} days ago`;
  const months = Math.round(days / 30);
  if (months < 12) return `Active ${months} ${months === 1 ? "month" : "months"} ago`;
  const years = Math.round(days / 365);
  return `Active ${years} ${years === 1 ? "year" : "years"} ago`;
}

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

  const createLink = (
    <Link
      to={`${ROUTES.DASHBOARD}/settings/workspace`}
      className="inline-flex h-10 items-center gap-2 rounded-xl border border-[var(--ky-border-strong,var(--ky-border))] bg-[var(--ky-bg-surface)] px-4 text-sm font-medium text-[var(--ky-text)] outline-none hover:bg-[var(--ky-bg-surface-sunken)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]"
    >
      <Plus className="size-4" aria-hidden /> Create workspace
    </Link>
  );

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
              const meta = [s ? `${s.memberCount} ${s.memberCount === 1 ? "member" : "members"}` : null, activeLabel(s?.lastActiveAt)].filter(Boolean);
              return (
                <li key={account.id}>
                  <button type="button" onClick={() => open(account)} className={cn(CARD, "group block w-full p-4 text-left")} aria-label={`Open ${account.accountName}`}>
                    <span className="flex items-start justify-between gap-3">
                      <span className={cn("grid size-10 place-items-center rounded-xl text-sm font-medium", TILES[i % TILES.length])} aria-hidden>
                        {initials(account.accountName || "")}
                      </span>
                      {plan && (
                        <span
                          className={cn(
                            "rounded-full px-3.5 py-1 text-xs font-medium",
                            /trial/i.test(plan)
                              ? "bg-[var(--ky-warning-bg)] text-[var(--ky-warning)]"
                              : /pro|business|enterprise|growth/i.test(plan)
                                ? "bg-[var(--ky-info-bg)] text-[var(--ky-info)]"
                                : "bg-[var(--ky-bg-surface-sunken)] text-[var(--ky-text-secondary)]",
                          )}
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
    </div>
  );
};

export default DashboardHomePage;
