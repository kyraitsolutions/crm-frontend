import { Eye, Info, KeyRound, Pause, Play, Plus, Trash2, TriangleAlert } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { KyraButton } from "@/components/kyra";
import { ROUTES } from "@/constants/routes";
import { cn } from "@/lib/utils";
import { hasPermission, PERMISSIONS } from "@/rbac";
import { ToastMessageService } from "@/services";
import { useAuthStore } from "@/stores";
import { useAccountAccessStore } from "@/stores/account-access.store";
import type { ApiError } from "@/types";
import { timeAgo } from "@/utils/date.utils";
import { DeveloperGuide } from "./components/DeveloperGuide";
import { CreateTokenDialog, DeleteTokenDialog, NewTokenDialog, RevealTokenDialog } from "./components/TokenDialogs";
import { webhookService } from "./services/webhook.service";
import type { TTokenUsage, TWebhookToken } from "./types/webhook.type";

// Settings › Developer space › Webhooks: API tokens for the incoming lead webhook.
// Several tokens per workspace (one per website or tool) up to the plan's limit. Each can be
// paused and resumed; creating one never stops the others. A token is shown in full once when
// created, and again later after a code sent to the user's email.

const toast = new ToastMessageService();
const CARD = "rounded-2xl border border-[var(--ky-border)] bg-[var(--ky-bg-surface)]";

export const webhookUrlFor = (accountId: string) => `${import.meta.env.VITE_API_URL}/api/webhook/${accountId}/lead`;

const dateLabel = (value?: string | null) => {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
};

function UsageMeter({ usage }: { usage: TTokenUsage }) {
  if (!usage) return null;
  if (usage.limit < 0) return <p className="text-xs text-[var(--ky-text-secondary)]">{usage.used} tokens · unlimited on your plan</p>;
  const full = usage.used >= usage.limit;
  const percent = usage.limit ? Math.min(100, Math.round((usage.used / usage.limit) * 100)) : 100;
  return (
    <div className="w-44 shrink-0">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="text-[var(--ky-text-secondary)]">Tokens on your plan</span>
        <span className={cn("font-medium", full ? "text-ky-warning" : "text-[var(--ky-text)]")}>
          {usage.used} of {usage.limit}
        </span>
      </div>
      <div
        className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[var(--ky-bg-surface-sunken)]"
        role="meter"
        aria-label="Tokens used"
        aria-valuemin={0}
        aria-valuemax={usage.limit}
        aria-valuenow={usage.used}
      >
        <span className={cn("block h-full rounded-full", full ? "bg-[var(--ky-warning)]" : "bg-[var(--ky-primary)]")} style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}

function StatusPill({ active }: { active: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium",
        active ? "bg-ky-success-bg text-ky-success" : "bg-[var(--ky-bg-surface-sunken)] text-[var(--ky-text-secondary)]",
      )}
    >
      <span aria-hidden className={cn("size-1.5 rounded-full", active ? "bg-[var(--ky-success)]" : "bg-[var(--ky-text-secondary)]")} />
      {active ? "Active" : "Paused"}
    </span>
  );
}

// const PAGE_SIZE = 20;

export default function Webhook() {
  const accountId = String(useAuthStore((s) => s.accountId) ?? "");
  const user = useAuthStore((s) => s.user);
  const accountPermissions = useAccountAccessStore((s) => s.permissions);
  const canEdit = hasPermission([...(accountPermissions ?? []), ...(user?.permissions ?? [])], PERMISSIONS.WEBHOOKS.UPDATE);

  const [tokens, setTokens] = useState<TWebhookToken[]>([]);
  const [usage, setUsage] = useState<TTokenUsage>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [creating, setCreating] = useState(false);
  const [created, setCreated] = useState<{ name: string; token: string } | null>(null);
  const [revealing, setRevealing] = useState<TWebhookToken | null>(null);
  const [deleting, setDeleting] = useState<TWebhookToken | null>(null);
  const [toggling, setToggling] = useState<string | null>(null);
  const [testToken, setTestToken] = useState("");

  const load = useCallback(async () => {
    if (!accountId) return;
    setStatus((s) => (s === "ready" ? s : "loading"));
    try {
      const res = await webhookService.list(accountId);
      setTokens(res?.docs ?? []);
      setUsage(res?.usage ?? null);
      setStatus("ready");
    } catch {
      setStatus("error");
    }
  }, [accountId]);

  useEffect(() => {
    void load();
  }, [load]);

  const atLimit = Boolean(usage && usage.limit >= 0 && usage.used >= usage.limit);

  const create = async (input: { name: string; description?: string }) => {
    const res = await webhookService.create(accountId, input);
    const doc = res?.doc;
    if (doc) setTokens((list) => [doc, ...list]);
    setUsage((u) => (u ? { ...u, used: u.used + 1 } : u));
    setCreating(false);
    if (res?.token) {
      setCreated({ name: doc?.name || input.name, token: res.token });
      setTestToken(res.token);
    }
  };

  const toggle = async (token: TWebhookToken) => {
    const next = !token.isActive;
    setToggling(token.id);
    setTokens((list) => list.map((t) => (t.id === token.id ? { ...t, isActive: next } : t)));
    try {
      await webhookService.update(accountId, token.id, { isActive: next });
      toast.success(next ? `${token.name} is active again` : `${token.name} paused. Requests with it are refused until you resume it.`);
    } catch (e) {
      setTokens((list) => list.map((t) => (t.id === token.id ? { ...t, isActive: token.isActive } : t)));
      toast.apiError((e as ApiError)?.message || "Couldn't change the token. Try again.");
    } finally {
      setToggling(null);
    }
  };

  const remove = async () => {
    if (!deleting) return;
    try {
      await webhookService.remove(accountId, deleting.id);
      setTokens((list) => list.filter((t) => t.id !== deleting.id));
      setUsage((u) => (u ? { ...u, used: Math.max(0, u.used - 1) } : u));
      toast.success(`${deleting.name} deleted`);
      setDeleting(null);
    } catch (e) {
      toast.apiError((e as ApiError)?.message || "Couldn't delete the token. Try again.");
    }
  };

  return (
    <div className="w-full pb-4">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0 flex-1 basis-80">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ky-primary-text)]">Developer space</p>
          <h1 className="mt-1 text-xl font-semibold text-[var(--ky-text)]">Webhooks</h1>
          <p className="mt-1 max-w-3xl text-sm text-[var(--ky-text-secondary)]">
            Send leads from your website, forms or other tools straight into this workspace. Create a token for each place you use it.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <UsageMeter usage={usage} />
          {canEdit && (
            <KyraButton onClick={() => setCreating(true)} disabled={status !== "ready" || atLimit} title={atLimit ? "Token limit reached on your plan" : undefined}>
              <Plus className="size-4" aria-hidden /> Create token
            </KyraButton>
          )}
        </div>
      </div>

      {atLimit && canEdit && (
        <p className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 rounded-xl bg-[var(--ky-warning-bg)] px-4 py-3 text-sm text-[var(--ky-text)]">
          <TriangleAlert className="size-4 shrink-0 text-[var(--ky-warning)]" aria-hidden />
          You've used all {usage?.limit} tokens on your plan. Delete one you don't need, or
          <Link to={`${ROUTES.DASHBOARD}/settings/subscription`} className="font-medium text-[var(--ky-primary-text)] underline-offset-4 hover:underline">
            upgrade your plan
          </Link>
          .
        </p>
      )}

      <section aria-labelledby="tokens-title" className="mt-6">
        <h2 id="tokens-title" className="text-[15px] font-semibold text-[var(--ky-text)]">
          API tokens
          {status === "ready" && <span className="ml-2 text-sm font-normal text-[var(--ky-text-secondary)]">{tokens.length}</span>}
        </h2>

        {status === "loading" ? (
          <ul className={cn(CARD, "mt-3 divide-y divide-[var(--ky-border)]")} aria-busy="true" aria-label="Loading tokens">
            {[0, 1].map((i) => (
              <li key={i} className="flex items-center gap-4 px-4 py-4">
                <span className="size-10 animate-pulse rounded-xl bg-[var(--ky-bg-surface-sunken)]" />
                <span className="h-4 w-48 animate-pulse rounded-md bg-[var(--ky-bg-surface-sunken)]" />
              </li>
            ))}
          </ul>
        ) : status === "error" ? (
          <div role="alert" className={cn(CARD, "mt-3 flex flex-col items-center px-6 py-12 text-center")}>
            <span className="grid size-11 place-items-center rounded-xl bg-[var(--ky-warning-bg)] text-[var(--ky-warning)]">
              <TriangleAlert className="size-5" aria-hidden />
            </span>
            <p className="mt-4 text-base font-semibold text-[var(--ky-text)]">Couldn't load your tokens</p>
            <p className="mt-1 text-sm text-[var(--ky-text-secondary)]">Check your connection and try again.</p>
            <KyraButton variant="secondary" onClick={() => void load()} className="mt-5">
              Try again
            </KyraButton>
          </div>
        ) : tokens.length === 0 ? (
          <div className={cn(CARD, "mt-3 flex flex-col items-center px-6 py-12 text-center")}>
            <span className="grid size-11 place-items-center rounded-xl bg-[var(--ky-primary-subtle)] text-[var(--ky-primary-text)]">
              <KeyRound className="size-5" aria-hidden />
            </span>
            <p className="mt-4 text-base font-semibold text-[var(--ky-text)]">No tokens yet</p>
            <p className="mt-1 max-w-sm text-sm text-[var(--ky-text-secondary)]">Create a token, then add it to your website or tool to start sending leads.</p>
            {canEdit && !atLimit && (
              <KyraButton onClick={() => setCreating(true)} className="mt-5">
                <Plus className="size-4" aria-hidden /> Create token
              </KyraButton>
            )}
          </div>
        ) : (
          <ul className={cn(CARD, "mt-3 divide-y divide-[var(--ky-border)]")} aria-label="API tokens">
            {tokens.map((token) => (
              <li key={token.id} className="flex flex-wrap items-center gap-x-4 gap-y-3 px-4 py-4 sm:px-5">
                <span
                  aria-hidden
                  className={cn(
                    "grid size-10 shrink-0 place-items-center rounded-xl",
                    token.isActive ? "bg-[var(--ky-primary-subtle)] text-[var(--ky-primary-text)]" : "bg-[var(--ky-bg-surface-sunken)] text-[var(--ky-text-secondary)]",
                  )}
                >
                  <KeyRound className="size-[18px]" />
                </span>
                <div className="min-w-0 flex-1 basis-60">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate font-medium text-[var(--ky-text)]">{token.name}</p>
                    <StatusPill active={token.isActive} />
                  </div>
                  {token.description && <p className="mt-0.5 truncate text-sm text-[var(--ky-text-secondary)]">{token.description}</p>}
                  <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--ky-text-secondary)]">
                    <code className="rounded bg-[var(--ky-bg-surface-sunken)] px-1.5 py-0.5 font-mono text-[var(--ky-text)]">{token.tokenPrefix}…</code>
                    <span>Created {dateLabel(token.createdAt)}</span>
                    <span>{token.lastUsedAt ? `Last used ${timeAgo(token.lastUsedAt)}` : "Not used yet"}</span>
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  {canEdit && (
                    <>
                      <KyraButton variant="secondary" size="sm" onClick={() => setRevealing(token)}>
                        <Eye className="size-4" aria-hidden /> Show token
                      </KyraButton>
                      <KyraButton
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => void toggle(token)}
                        disabled={toggling === token.id}
                        aria-label={token.isActive ? `Pause ${token.name}` : `Resume ${token.name}`}
                        title={token.isActive ? "Pause" : "Resume"}
                      >
                        {token.isActive ? <Pause className="size-4" aria-hidden /> : <Play className="size-4" aria-hidden />}
                      </KyraButton>
                      <KyraButton variant="ghost" size="icon-sm" onClick={() => setDeleting(token)} aria-label={`Delete ${token.name}`} title="Delete">
                        <Trash2 className="size-4" aria-hidden />
                      </KyraButton>
                    </>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
        {status === "ready" && tokens.length > 0 && (
          <p className="mt-3 flex items-start gap-2 text-xs text-[var(--ky-text-secondary)]">
            <Info className="mt-px size-3.5 shrink-0" aria-hidden />
            Pause a token to stop requests with it for a while; the others keep working. Showing a token needs a code sent to your email.
          </p>
        )}
      </section>

      <div className="mt-8">
        <DeveloperGuide url={webhookUrlFor(accountId)} testToken={testToken} />
      </div>

      <CreateTokenDialog open={creating} onOpenChange={setCreating} onCreate={create} />
      <NewTokenDialog created={created} onClose={() => setCreated(null)} />
      <RevealTokenDialog accountId={accountId} email={user?.email} token={revealing} onClose={() => setRevealing(null)} onRevealed={setTestToken} />
      <DeleteTokenDialog token={deleting} onClose={() => setDeleting(null)} onConfirm={remove} />
    </div>
  );
}
