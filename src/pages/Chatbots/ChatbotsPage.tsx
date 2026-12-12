import { Bot, Code2, Ellipsis, Loader2, Pencil, Plus, Search, Trash2, Workflow } from "lucide-react";
import { enqueueSnackbar } from "notistack";
import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import { KyraButton } from "@/components/kyra";
import { FeatureGate } from "@/components/subscription/FeatureGate";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Switch } from "@/components/ui/switch";
import { ROUTES } from "@/constants/routes";
import { CHATBOT_PATHS } from "@/constants/routes/chatbot.path";
import { FEATURE } from "@/constants/subscription.constant";
import useDebounce from "@/hooks/useDebounce";
import { cn } from "@/lib/utils";
import { useChatFlowStore } from "@/pages/ChatFlows/store/chatflow.store";
import { CARD, DIALOG, EmptyState, ErrorBanner, INPUT, MUTED, PageHeader, Pill, Skeleton, day, num } from "@/pages/EmailMarketing/ui/email-ui";
import { PERMISSIONS, hasPermission } from "@/rbac";
import { useAuthStore } from "@/stores";
import { useAccountAccessStore } from "@/stores/account-access.store";
import type { ApiError } from "@/types";

import { installCode, type TChatbotListItem } from "./chatbot-form";
import { chatbotApi } from "./chatbot.service";

/** Chatbots list: on / off, flow, install code, edit, delete. */
export function ChatbotsPage() {
  const accountId = useAuthStore((s) => s.accountId) ?? "";
  const navigate = useNavigate();
  const permissions = useAccountAccessStore((s) => s.permissions);
  const can = (p: string) => hasPermission(permissions, p);
  const { flows, fetchFlows } = useChatFlowStore();

  const [items, setItems] = useState<TChatbotListItem[]>([]);
  const [counts, setCounts] = useState({ total: 0, active: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const q = useDebounce(search.trim(), 300);
  const [busy, setBusy] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<TChatbotListItem | null>(null);

  const load = useCallback(async () => {
    if (!accountId) return;
    setLoading(true);
    setError("");
    try {
      const res = await chatbotApi.list(accountId, { search: q || undefined, limit: 100 });
      const docs = res.data?.docs ?? [];
      setItems(docs);
      setCounts(res.data?.counts ?? { total: docs.length, active: docs.filter((d) => d.status).length });
    } catch (e) {
      setError((e as ApiError)?.message || "Couldn't load chatbots.");
    } finally {
      setLoading(false);
    }
  }, [accountId, q]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (accountId) void fetchFlows(accountId);
  }, [accountId, fetchFlows]);

  const toggle = async (bot: TChatbotListItem, status: boolean) => {
    setBusy(bot.id);
    setItems((list) => list.map((b) => (b.id === bot.id ? { ...b, status } : b)));
    setCounts((c) => ({ ...c, active: c.active + (status ? 1 : -1) }));
    try {
      await chatbotApi.update(accountId, bot.id, { status });
      enqueueSnackbar(status ? `“${bot.name}” is on.` : `“${bot.name}” is off and hidden on your website.`, { variant: "success" });
    } catch (e) {
      setItems((list) => list.map((b) => (b.id === bot.id ? { ...b, status: !status } : b)));
      setCounts((c) => ({ ...c, active: c.active + (status ? -1 : 1) }));
      enqueueSnackbar((e as ApiError)?.message || "Couldn't change it.", { variant: "error" });
    } finally {
      setBusy(null);
    }
  };

  const copyCode = async (bot: TChatbotListItem) => {
    try {
      await navigator.clipboard.writeText(installCode(accountId, bot.id, "html"));
      enqueueSnackbar("Install code copied. Paste it before </body> on your website.", { variant: "success" });
    } catch {
      navigate(`${CHATBOT_PATHS.getBuilder(accountId, bot.id)}#cb-section-install`);
    }
  };

  const remove = async () => {
    if (!deleting) return;
    const bot = deleting;
    setBusy(bot.id);
    try {
      await chatbotApi.remove(accountId, bot.id);
      setItems((list) => list.filter((b) => b.id !== bot.id));
      setCounts((c) => ({ total: Math.max(0, c.total - 1), active: Math.max(0, c.active - (bot.status ? 1 : 0)) }));
      enqueueSnackbar(`“${bot.name}” deleted.`, { variant: "success" });
      setDeleting(null);
    } catch (e) {
      enqueueSnackbar((e as ApiError)?.message || "Couldn't delete it.", { variant: "error" });
    } finally {
      setBusy(null);
    }
  };

  const flowName = (id?: string | null) => (id ? flows.find((f) => f.id === id) : undefined);
  const canCreate = can(PERMISSIONS.CHATBOTS.CREATE);
  const createButton = canCreate && (
    <KyraButton asChild>
      <Link to={CHATBOT_PATHS.getCreate(accountId)}>
        <Plus aria-hidden /> New chatbot
      </Link>
    </KyraButton>
  );

  return (
    <FeatureGate feature={FEATURE.CHATBOTS}>
      <div className="min-h-full bg-[var(--ky-bg-canvas)] px-4 py-6 sm:px-6 lg:px-8">
        <PageHeader eyebrow="Automation" icon={Bot} title="Chatbots" description="Chat with website visitors, answer common questions and capture leads, day and night." actions={createButton} />

        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className={cn("text-sm", MUTED)} aria-live="polite">
            {loading && !items.length ? "Loading…" : `${num(counts.total)} chatbot${counts.total === 1 ? "" : "s"} · ${num(counts.active)} on`}
          </p>
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[var(--ky-text-secondary)]" aria-hidden />
            <label htmlFor="cb-search" className="sr-only">Search chatbots</label>
            <input id="cb-search" type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search chatbots" className={cn(INPUT, "pl-9")} />
          </div>
        </div>

        {error && (
          <div className="mt-4">
            <ErrorBanner text={error} onRetry={load} />
          </div>
        )}

        <div className="@container mt-4">
          {loading && !items.length ? (
            <div className="grid gap-4 @2xl:grid-cols-2 @6xl:grid-cols-3">
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} className="h-44 rounded-2xl" />
              ))}
            </div>
          ) : !items.length && !error ? (
            <EmptyState
              icon={Bot}
              title={q ? "No chatbots match" : "No chatbots yet"}
              text={q ? `Nothing found for “${q}”.` : "Create a chatbot, pick its colours and messages, then paste one line of code on your website."}
              action={q ? <KyraButton variant="secondary" onClick={() => setSearch("")}>Clear search</KyraButton> : createButton || undefined}
            />
          ) : (
            <ul className="grid gap-4 @2xl:grid-cols-2 @6xl:grid-cols-3">
              {items.map((bot) => {
                const flow = flowName(bot.flowId);
                return (
                  <li key={bot.id} className={cn(CARD, "flex flex-col p-5 transition-shadow hover:shadow-[var(--ky-shadow-sm,0_2px_8px_rgba(0,0,0,0.06))]")}>
                    <div className="flex items-start gap-3">
                      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[var(--ky-brand-subtle,var(--ky-bg-surface-sunken))] text-[var(--ky-primary-text)]" aria-hidden>
                        <Bot className="size-5" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <Link to={CHATBOT_PATHS.getBuilder(accountId, bot.id)} className="block truncate text-[15px] font-semibold text-[var(--ky-text)] hover:underline">
                          {bot.name}
                        </Link>
                        <p className={cn("mt-0.5 line-clamp-2 text-sm", MUTED)}>{bot.description || "No description"}</p>
                      </div>
                      <RowMenu bot={bot} busy={busy === bot.id} can={can} accountId={accountId} onCopy={() => copyCode(bot)} onDelete={() => setDeleting(bot)} />
                    </div>

                    <div className="mb-4 mt-4 flex flex-wrap items-center gap-2 text-xs">
                      {flow ? (
                        <Pill tone={flow.status === "published" ? "info" : "warning"} icon={Workflow}>
                          {flow.name}
                          {flow.status === "published" ? "" : ` · ${flow.status}`}
                        </Pill>
                      ) : (
                        <Pill tone="neutral" icon={Workflow}>Welcome message only</Pill>
                      )}
                      <span className={MUTED}>Created {day(bot.createdAt)}</span>
                    </div>

                    <div className="mt-auto flex items-center justify-between gap-3 border-t border-[var(--ky-border)] pt-4">
                      <label htmlFor={`cb-on-${bot.id}`} className="flex items-center gap-2.5 text-sm font-medium text-[var(--ky-text)]">
                        <Switch id={`cb-on-${bot.id}`} checked={bot.status} disabled={!can(PERMISSIONS.CHATBOTS.UPDATE) || busy === bot.id} onCheckedChange={(v) => toggle(bot, v)} />
                        {bot.status ? "On" : "Off"}
                      </label>
                      <KyraButton asChild variant="secondary" size="sm">
                        <Link to={CHATBOT_PATHS.getBuilder(accountId, bot.id)}>
                          <Pencil aria-hidden /> {can(PERMISSIONS.CHATBOTS.UPDATE) ? "Edit" : "View"}
                        </Link>
                      </KyraButton>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <Dialog open={!!deleting} onOpenChange={(o) => !o && busy == null && setDeleting(null)}>
          <DialogContent className={cn(DIALOG, "sm:max-w-md")}>
            <DialogHeader>
              <DialogTitle>Delete “{deleting?.name}”?</DialogTitle>
              <DialogDescription>It stops answering on your website straight away, and its settings are deleted. Leads it already captured stay in Kyra.</DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <KyraButton variant="secondary" onClick={() => setDeleting(null)} disabled={busy != null}>
                Cancel
              </KyraButton>
              <KyraButton variant="danger-solid" onClick={remove} loading={busy === deleting?.id} loadingText="Deleting…">
                <Trash2 aria-hidden /> Delete chatbot
              </KyraButton>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </FeatureGate>
  );
}

function RowMenu({ bot, busy, can, accountId, onCopy, onDelete }: { bot: TChatbotListItem; busy: boolean; can: (p: string) => boolean; accountId: string; onCopy: () => void; onDelete: () => void }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={`Actions for ${bot.name}`}
          disabled={busy}
          className="-mr-2 -mt-1 grid size-9 shrink-0 place-items-center rounded-lg text-[var(--ky-text-secondary)] outline-none hover:bg-[var(--ky-bg-surface-sunken)] hover:text-[var(--ky-text)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]"
        >
          {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Ellipsis className="size-4" aria-hidden />}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52 border-[var(--ky-border)] bg-[var(--ky-bg-surface)] text-[var(--ky-text)]">
        <DropdownMenuItem asChild>
          <Link to={CHATBOT_PATHS.getBuilder(accountId, bot.id)}>
            <Pencil className="size-4" aria-hidden /> {can(PERMISSIONS.CHATBOTS.UPDATE) ? "Edit settings" : "View settings"}
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={onCopy}>
          <Code2 className="size-4" aria-hidden /> Copy install code
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link to={`${ROUTES.DASHBOARD}/settings/chatflows`}>
            <Workflow className="size-4" aria-hidden /> Manage flows
          </Link>
        </DropdownMenuItem>
        {can(PERMISSIONS.CHATBOTS.DELETE) && (
          <DropdownMenuItem onSelect={onDelete} className="text-[var(--ky-danger)] focus:text-[var(--ky-danger)]">
            <Trash2 className="size-4" aria-hidden /> Delete
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export default ChatbotsPage;
