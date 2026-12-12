import { Archive, ArchiveRestore, Bot, CircleDot, Copy, Ellipsis, FilePen, Loader2, MessageCircle, Pencil, Plus, Rocket, Search, Sparkles, Trash2, Workflow } from "lucide-react";
import { enqueueSnackbar } from "notistack";
import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";

import { KyraButton, KyraSlidingTabs } from "@/components/kyra";
import { FeatureGate } from "@/components/subscription/FeatureGate";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { CHATFLOW_PATHS } from "@/constants/routes/chat-flow.path";
import { FEATURE } from "@/constants/subscription.constant";
import useDebounce from "@/hooks/useDebounce";
import { cn } from "@/lib/utils";
import { CARD, DIALOG, EmptyState, ErrorBanner, INPUT, MUTED, PageHeader, Pill, Skeleton, num, when } from "@/pages/EmailMarketing/ui/email-ui";
import { PERMISSIONS, hasPermission } from "@/rbac";
import { useAuthStore } from "@/stores";
import { useAccountAccessStore } from "@/stores/account-access.store";
import type { ApiError } from "@/types";

import { chatflowService } from "./services/chatflow.service";
import type { TChatFlowCounts, TChatFlowStatus, TChatFlowSummary } from "./types/chatflow.type";

const TABS = [
  { value: "all", label: "All" },
  { value: "published", label: "Live" },
  { value: "draft", label: "Drafts" },
  { value: "archived", label: "Archived" },
] as const;
type TTab = (typeof TABS)[number]["value"];

const STATUS: Record<TChatFlowStatus, { label: string; tone: "success" | "warning" | "neutral"; icon: typeof Rocket }> = {
  published: { label: "Live", tone: "success", icon: Rocket },
  draft: { label: "Draft", tone: "warning", icon: FilePen },
  archived: { label: "Archived", tone: "neutral", icon: Archive },
};

const toast = (message: string, variant: "success" | "error" = "success") => enqueueSnackbar(message, { variant });

/** "Used by Website help and WhatsApp auto-reply" */
export function usageText(flow: Pick<TChatFlowSummary, "usage">) {
  const parts = [...(flow.usage?.chatbots ?? []).map((b) => b.name), ...(flow.usage?.whatsapp ? ["WhatsApp auto-reply"] : [])];
  if (!parts.length) return "";
  if (parts.length <= 2) return parts.join(" and ");
  return `${parts.slice(0, 2).join(", ")} and ${parts.length - 2} more`;
}

/** Automation › Chatflows: the conversations your chatbots and WhatsApp auto-reply walk people through. */
export default function ChatFlows() {
  const accountId = useAuthStore((s) => s.accountId) ?? "";
  const permissions = useAccountAccessStore((s) => s.permissions) ?? [];
  const can = (p: string) => hasPermission(permissions, p);

  const [params, setParams] = useSearchParams();
  const tab = (TABS.some((t) => t.value === params.get("status")) ? params.get("status") : "all") as TTab;
  const [query, setQuery] = useState(params.get("q") ?? "");
  const search = useDebounce(query.trim(), 300);

  const [items, setItems] = useState<TChatFlowSummary[]>([]);
  const [counts, setCounts] = useState<TChatFlowCounts | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [busy, setBusy] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<TChatFlowSummary | null>(null);

  const setTab = (value: TTab) => {
    const p = new URLSearchParams(params);
    if (value === "all") p.delete("status");
    else p.set("status", value);
    setParams(p, { replace: true });
  };

  const load = useCallback(async () => {
    if (!accountId) return;
    setState("loading");
    try {
      const res = await chatflowService.list(accountId, { search: search || undefined, status: tab === "all" ? undefined : tab, limit: 200 });
      setItems(res.data.docs ?? []);
      setCounts(res.data.counts ?? null);
      setState("ready");
    } catch {
      setState("error");
    }
  }, [accountId, search, tab]);

  useEffect(() => {
    void load();
  }, [load]);

  const changeStatus = async (flow: TChatFlowSummary, status: TChatFlowStatus) => {
    setBusy(flow.id);
    try {
      await chatflowService.setStatus(accountId, flow.id, status);
      toast(status === "published" ? `“${flow.name}” is live.` : status === "archived" ? `“${flow.name}” archived.` : `“${flow.name}” moved to drafts.`);
      await load();
    } catch (e) {
      toast((e as ApiError)?.message || "Couldn't change it.", "error");
    } finally {
      setBusy(null);
    }
  };

  const duplicate = async (flow: TChatFlowSummary) => {
    setBusy(flow.id);
    try {
      await chatflowService.duplicate(accountId, flow.id);
      toast(`Copied “${flow.name}” as a draft.`);
      if (tab !== "all" && tab !== "draft") setTab("draft");
      else await load();
    } catch (e) {
      toast((e as ApiError)?.message || "Couldn't copy it.", "error");
    } finally {
      setBusy(null);
    }
  };

  const remove = async () => {
    if (!deleting) return;
    const flow = deleting;
    setBusy(flow.id);
    try {
      await chatflowService.deleteChatFlow(accountId, flow.id);
      toast(`“${flow.name}” deleted.`);
      setDeleting(null);
      await load();
    } catch (e) {
      toast((e as ApiError)?.message || "Couldn't delete it.", "error");
    } finally {
      setBusy(null);
    }
  };

  const canCreate = can(PERMISSIONS.CHATBOTS.CREATE);
  const canEdit = can(PERMISSIONS.CHATBOTS.UPDATE);
  const loading = state === "loading" && !counts;
  const filtered = !!search || tab !== "all";

  const createButtons = canCreate && (
    <>
      <KyraButton asChild variant="secondary">
        <Link to={CHATFLOW_PATHS.createWithAi()}>
          <Sparkles aria-hidden /> Draft with AI
        </Link>
      </KyraButton>
      <KyraButton asChild>
        <Link to={CHATFLOW_PATHS.create()}>
          <Plus aria-hidden /> New flow
        </Link>
      </KyraButton>
    </>
  );

  return (
    <FeatureGate feature={FEATURE.CHATBOTS}>
      <div className="min-h-full bg-[var(--ky-bg-canvas)] px-4 py-6 sm:px-6 lg:px-8">
        <PageHeader
          eyebrow="Automation"
          icon={Workflow}
          title="Chatflows"
          description="Step-by-step conversations your chatbots and WhatsApp auto-reply walk people through: questions, buttons, lead capture and hand-off."
          actions={createButtons || undefined}
        />

        <div className="mt-6 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <KyraSlidingTabs
            label="Flow status"
            items={TABS.map((t) => ({ value: t.value, label: t.label, count: counts ? counts[t.value] : undefined }))}
            value={tab}
            onChange={setTab}
          />
          <div className="relative w-full lg:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[var(--ky-text-secondary)]" aria-hidden />
            <label htmlFor="cf-search" className="sr-only">
              Search flows
            </label>
            <input id="cf-search" type="search" value={query} maxLength={80} onChange={(e) => setQuery(e.target.value)} placeholder="Search flows" className={cn(INPUT, "pl-9")} />
          </div>
        </div>

        {state === "error" && (
          <div className="mt-4">
            <ErrorBanner text={counts ? "Couldn't refresh. Showing the last list loaded." : "Couldn't load your flows."} onRetry={load} />
          </div>
        )}

        <div className={cn("@container mt-4", state === "loading" && counts && "opacity-60 transition-opacity")}>
          {loading ? (
            <div className="grid gap-4 @2xl:grid-cols-2 @6xl:grid-cols-3" aria-busy="true" aria-label="Loading flows">
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} className="h-48 rounded-2xl" />
              ))}
            </div>
          ) : !items.length && state !== "error" ? (
            <EmptyState
              icon={Workflow}
              title={search ? "No flows match" : filtered ? "Nothing here" : "No flows yet"}
              text={
                search
                  ? `Nothing found for “${search}”.`
                  : filtered
                    ? "No flows have this status."
                    : "Build a conversation step by step, or describe it and let AI draft it. Then attach it to a chatbot or WhatsApp auto-reply."
              }
              action={search ? <KyraButton variant="secondary" onClick={() => setQuery("")}>Clear search</KyraButton> : !filtered && createButtons ? <div className="flex flex-wrap justify-center gap-2">{createButtons}</div> : undefined}
            />
          ) : (
            <ul className="grid gap-4 @2xl:grid-cols-2 @6xl:grid-cols-3">
              {items.map((flow) => {
                const status = STATUS[flow.status] ?? STATUS.draft;
                const used = usageText(flow);
                return (
                  <li key={flow.id} className={cn(CARD, "flex flex-col p-5 transition-shadow hover:shadow-[var(--ky-shadow-sm,0_2px_8px_rgba(0,0,0,0.06))]")}>
                    <div className="flex items-start gap-3">
                      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[var(--ky-brand-subtle,var(--ky-bg-surface-sunken))] text-[var(--ky-primary-text)]" aria-hidden>
                        <Workflow className="size-5" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <Link to={CHATFLOW_PATHS.edit(flow.id)} className="block truncate text-[15px] font-semibold text-[var(--ky-text)] hover:underline">
                          {flow.name}
                        </Link>
                        <p className={cn("mt-0.5 line-clamp-2 text-sm", MUTED)}>{flow.description || `${num(flow.steps)} ${flow.steps === 1 ? "step" : "steps"} · version ${Math.round(flow.version || 1)}`}</p>
                      </div>
                      <RowMenu
                        flow={flow}
                        busy={busy === flow.id}
                        can={can}
                        onStatus={(s) => changeStatus(flow, s)}
                        onDuplicate={() => duplicate(flow)}
                        onDelete={() => setDeleting(flow)}
                      />
                    </div>

                    <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
                      <Pill tone={status.tone} icon={status.icon}>
                        {status.label}
                      </Pill>
                      <Pill tone="neutral" icon={CircleDot}>
                        {num(flow.steps)} {flow.steps === 1 ? "step" : "steps"}
                      </Pill>
                    </div>

                    <p className={cn("mb-4 mt-3 flex items-start gap-1.5 text-xs", MUTED)}>
                      {used ? (
                        <>
                          {flow.usage.whatsapp && !flow.usage.chatbots.length ? <MessageCircle className="mt-px size-3.5 shrink-0" aria-hidden /> : <Bot className="mt-px size-3.5 shrink-0" aria-hidden />}
                          <span>
                            Used by <span className="font-medium text-[var(--ky-text)]">{used}</span>
                          </span>
                        </>
                      ) : (
                        <span>Not attached to a chatbot or WhatsApp yet</span>
                      )}
                    </p>

                    <div className="mt-auto flex items-center justify-between gap-3 border-t border-[var(--ky-border)] pt-4">
                      <span className={cn("text-xs", MUTED)}>Edited {when(flow.updatedAt)}</span>
                      <KyraButton asChild variant="secondary" size="sm">
                        <Link to={CHATFLOW_PATHS.edit(flow.id)}>
                          <Pencil aria-hidden /> {canEdit ? "Edit flow" : "View flow"}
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
              <DialogDescription>
                {deleting && usageText(deleting)
                  ? `${usageText(deleting)} will stop using it straight away${deleting.usage.whatsapp ? ", and WhatsApp auto-reply by this flow switches off" : ""}. This can't be undone.`
                  : "The flow and its steps are deleted. This can't be undone."}
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <KyraButton variant="secondary" onClick={() => setDeleting(null)} disabled={busy != null}>
                Cancel
              </KyraButton>
              <KyraButton variant="danger-solid" onClick={remove} loading={busy === deleting?.id} loadingText="Deleting…">
                <Trash2 aria-hidden /> Delete flow
              </KyraButton>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </FeatureGate>
  );
}

function RowMenu({
  flow,
  busy,
  can,
  onStatus,
  onDuplicate,
  onDelete,
}: {
  flow: TChatFlowSummary;
  busy: boolean;
  can: (p: string) => boolean;
  onStatus: (s: TChatFlowStatus) => void;
  onDuplicate: () => void;
  onDelete: () => void;
}) {
  const canEdit = can(PERMISSIONS.CHATBOTS.UPDATE);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={`Actions for ${flow.name}`}
          disabled={busy}
          className="-mr-2 -mt-1 grid size-9 shrink-0 place-items-center rounded-lg text-[var(--ky-text-secondary)] outline-none hover:bg-[var(--ky-bg-surface-sunken)] hover:text-[var(--ky-text)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]"
        >
          {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Ellipsis className="size-4" aria-hidden />}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52 border-[var(--ky-border)] bg-[var(--ky-bg-surface)] text-[var(--ky-text)]">
        <DropdownMenuItem asChild>
          <Link to={CHATFLOW_PATHS.edit(flow.id)}>
            <Pencil className="size-4" aria-hidden /> {canEdit ? "Edit flow" : "View flow"}
          </Link>
        </DropdownMenuItem>
        {can(PERMISSIONS.CHATBOTS.CREATE) && (
          <DropdownMenuItem onSelect={onDuplicate}>
            <Copy className="size-4" aria-hidden /> Make a copy
          </DropdownMenuItem>
        )}
        {canEdit && flow.status !== "published" && flow.steps > 0 && (
          <DropdownMenuItem onSelect={() => onStatus("published")}>
            <Rocket className="size-4" aria-hidden /> Make live
          </DropdownMenuItem>
        )}
        {canEdit && flow.status === "published" && (
          <DropdownMenuItem onSelect={() => onStatus("draft")}>
            <FilePen className="size-4" aria-hidden /> Move to drafts
          </DropdownMenuItem>
        )}
        {canEdit && flow.status !== "archived" && (
          <DropdownMenuItem onSelect={() => onStatus("archived")}>
            <Archive className="size-4" aria-hidden /> Archive
          </DropdownMenuItem>
        )}
        {canEdit && flow.status === "archived" && (
          <DropdownMenuItem onSelect={() => onStatus("draft")}>
            <ArchiveRestore className="size-4" aria-hidden /> Restore to drafts
          </DropdownMenuItem>
        )}
        {can(PERMISSIONS.CHATBOTS.DELETE) && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={onDelete} className="text-[var(--ky-danger)] focus:text-[var(--ky-danger)]">
              <Trash2 className="size-4" aria-hidden /> Delete
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
