import { BarChart3, CalendarDays, CircleDot, CirclePause, CirclePlay, CircleSlash, Copy, Ellipsis, Loader2, MailOpen, MailX, Megaphone, MousePointerClick, Pencil, Plus, Search, Send, Trash2, UsersRound } from "lucide-react";
import { enqueueSnackbar } from "notistack";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";

import { KyraButton, KyraTh } from "@/components/kyra";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { FeatureGate } from "@/components/subscription/FeatureGate";
import { FEATURE } from "@/constants/subscription.constant";
import useDebounce from "@/hooks/useDebounce";
import { cn } from "@/lib/utils";
import { PERMISSIONS, hasPermission } from "@/rbac";
import { useAuthStore } from "@/stores";
import { useAccountAccessStore } from "@/stores/account-access.store";
import type { ApiError } from "@/types";

import { emailPaths } from "./email-paths";
import { emailMarketingService } from "./services/email-marketing.service";
import type { EmailCampaign } from "./types";
import { CARD, CampaignStatus, DIALOG, EmailPage, EmptyState, ErrorBanner, INPUT, MUTED, PageHeader, Skeleton, num, pct, when } from "./ui/email-ui";

const TABS = [
  { value: "ALL", label: "All" },
  { value: "DRAFT", label: "Drafts" },
  { value: "SCHEDULED", label: "Scheduled" },
  { value: "SENDING", label: "Sending" },
  { value: "COMPLETED", label: "Sent" },
  { value: "PAUSED", label: "Paused" },
  { value: "FAILED", label: "Failed" },
] as const;
const PAGE = 20;

type TList = { docs: (EmailCampaign & { startedAt?: string; completedAt?: string })[]; total: number; totalPages: number; counts: Record<string, number> };

const rate = (part?: number, whole?: number) => (whole ? (100 * (part ?? 0)) / whole : null);
const toast = (message: string, variant: "success" | "error" | "info" = "success") => enqueueSnackbar(message, { variant });

/** Campaigns: every email campaign in the workspace, with status tabs, search and quick actions. */
export default function CampaignsPage() {
  const accountId = useAuthStore((s) => s.accountId) ?? "";
  const permissions = useAccountAccessStore((s) => s.permissions) ?? [];
  const can = (p: string) => hasPermission(permissions, p);
  const paths = emailPaths(accountId);
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const status = (TABS.some((t) => t.value === params.get("status")) ? params.get("status") : "ALL") as (typeof TABS)[number]["value"];
  const page = Math.max(1, Number(params.get("page")) || 1);
  const [query, setQuery] = useState(params.get("q") ?? "");
  const search = useDebounce(query, 300);
  const [list, setList] = useState<TList | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [busy, setBusy] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<EmailCampaign | null>(null);

  const update = (next: Record<string, string | null>) => {
    const p = new URLSearchParams(params);
    for (const [k, v] of Object.entries(next)) {
      if (v == null || v === "" || (k === "status" && v === "ALL") || (k === "page" && v === "1")) p.delete(k);
      else p.set(k, v);
    }
    setParams(p, { replace: true });
  };

  useEffect(() => {
    if ((params.get("q") ?? "") !== search) update({ q: search || null, page: null });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  const load = useCallback(async () => {
    if (!accountId) return;
    setState("loading");
    try {
      const res = await emailMarketingService.listCampaigns(accountId, { page, limit: PAGE, status, search: params.get("q") || undefined });
      const data = res.data as unknown as { docs: TList["docs"]; pagination?: { totalDocs?: number; totalPages?: number }; counts?: Record<string, number> };
      setList({ docs: data.docs ?? [], total: data.pagination?.totalDocs ?? data.docs?.length ?? 0, totalPages: data.pagination?.totalPages ?? 1, counts: data.counts ?? {} });
      setState("ready");
    } catch {
      setState("error");
    }
  }, [accountId, page, status, params]);

  useEffect(() => {
    void load();
  }, [load]);

  const allCount = useMemo(() => Object.values(list?.counts ?? {}).reduce((a, b) => a + b, 0), [list]);

  const act = async (c: EmailCampaign, action: "pause" | "resume" | "cancel" | "duplicate") => {
    setBusy(c.id);
    try {
      if (action === "pause") {
        await emailMarketingService.pause(accountId, c.id);
        toast(`"${c.name}" paused`);
      } else if (action === "resume") {
        await emailMarketingService.sendNow(accountId, c.id);
        toast(`"${c.name}" is sending again`);
      } else if (action === "cancel") {
        await emailMarketingService.cancel(accountId, c.id);
        toast(`"${c.name}" cancelled`);
      } else {
        const full = (await emailMarketingService.getCampaign(accountId, c.id)).data.doc as EmailCampaign;
        const res = await emailMarketingService.createCampaign(accountId, {
          name: `${full.name} (copy)`,
          subject: full.subject,
          previewText: full.previewText,
          fromName: full.fromName,
          fromEmail: full.fromEmail,
          replyTo: full.replyTo,
          html: full.html,
          audience: full.audience,
        });
        toast("Copy created as a draft");
        navigate(paths.editCampaign(String(res.data.doc?.id)));
        return;
      }
      await load();
    } catch (e) {
      toast((e as ApiError)?.message || "That didn't work. Try again.", "error");
    } finally {
      setBusy(null);
    }
  };

  const remove = async () => {
    if (!deleting) return;
    setBusy(deleting.id);
    try {
      await emailMarketingService.deleteCampaign(accountId, deleting.id);
      toast(`"${deleting.name}" deleted`);
      setDeleting(null);
      await load();
    } catch (e) {
      toast((e as ApiError)?.message || "Couldn't delete it.", "error");
    } finally {
      setBusy(null);
    }
  };

  const loading = state === "loading" && !list;

  return (
    <FeatureGate feature={FEATURE.EMAIL_MARKETING}>
      <EmailPage>
        <PageHeader
          title="Campaigns"
          icon={Megaphone}
          description="Create, schedule and follow every email campaign."
          actions={
            can(PERMISSIONS.EMAIL_MARKETING.CREATE) && (
              <KyraButton asChild>
                <Link to={paths.createCampaign}>
                  <Plus aria-hidden /> New campaign
                </Link>
              </KyraButton>
            )
          }
        />

        <div className="mt-6 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div role="tablist" aria-label="Status" className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1">
            {TABS.map((t) => {
              const count = t.value === "ALL" ? allCount : (list?.counts[t.value] ?? 0);
              const active = status === t.value;
              return (
                <button
                  key={t.value}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => update({ status: t.value, page: null })}
                  className={cn(
                    "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg px-3 text-sm font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]",
                    active ? "bg-[var(--ky-primary-subtle)] text-[var(--ky-primary-text)]" : "text-[var(--ky-text-secondary)] hover:bg-[var(--ky-bg-surface-sunken)] hover:text-[var(--ky-text)]",
                  )}
                >
                  {t.label}
                  {list && <span className={cn("rounded-full px-1.5 text-xs tabular-nums", active ? "bg-[var(--ky-bg-surface)]" : "bg-[var(--ky-bg-surface-sunken)]")}>{count}</span>}
                </button>
              );
            })}
          </div>
          <label className="relative block w-full lg:w-72">
            <span className="sr-only">Search campaigns</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[var(--ky-text-secondary)]" aria-hidden />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search campaigns" className={cn(INPUT, "pl-9")} />
          </label>
        </div>

        {state === "error" && (
          <div className="mt-4">
            <ErrorBanner text="Couldn't load campaigns." onRetry={load} />
          </div>
        )}

        <div className={cn(CARD, "mt-4 overflow-hidden", state === "loading" && list && "opacity-60")}>
          {loading ? (
            <div className="space-y-2 p-4">
              {[0, 1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-14" />
              ))}
            </div>
          ) : !list?.docs.length ? (
            <div className="p-4">
              <EmptyState
                icon={Send}
                title={params.get("q") ? "No campaigns match" : status === "ALL" ? "No campaigns yet" : "Nothing here"}
                text={status === "ALL" && !params.get("q") ? "Write an email, pick a group or your contacts, and send it now or later." : "Try another tab or search."}
                action={
                  status === "ALL" &&
                  !params.get("q") &&
                  can(PERMISSIONS.EMAIL_MARKETING.CREATE) && (
                    <KyraButton asChild size="sm">
                      <Link to={paths.createCampaign}>
                        <Plus aria-hidden /> Create your first campaign
                      </Link>
                    </KyraButton>
                  )
                }
              />
            </div>
          ) : (
            <>
              {/* Table from tablet up */}
              <table className="hidden w-full text-sm md:table">
                <thead>
                  <tr className={cn("border-b border-[var(--ky-border)] text-left text-xs", MUTED)}>
                    <KyraTh icon={Megaphone} className="px-5 py-3 font-medium">Campaign</KyraTh>
                    <KyraTh icon={CircleDot} className="px-3 py-3 font-medium">Status</KyraTh>
                    <KyraTh icon={UsersRound} className="px-3 py-3 text-right font-medium">Recipients</KyraTh>
                    <KyraTh icon={MailOpen} className="px-3 py-3 text-right font-medium">Opened</KyraTh>
                    <KyraTh icon={MousePointerClick} className="hidden px-3 py-3 text-right font-medium lg:table-cell">Clicked</KyraTh>
                    <KyraTh icon={MailX} className="hidden px-3 py-3 text-right font-medium lg:table-cell">Bounced</KyraTh>
                    <KyraTh icon={CalendarDays} className="px-3 py-3 font-medium">Date</KyraTh>
                    <th className="w-12 px-3 py-3">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {list.docs.map((c) => {
                    const sent = c.sentCount ?? 0;
                    const base = c.deliveredCount || sent;
                    return (
                      <tr key={c.id} className="border-b border-[var(--ky-border)] last:border-0 hover:bg-[var(--ky-bg-surface-sunken)]">
                        <td className="max-w-[22rem] px-5 py-3">
                          <Link to={c.status === "DRAFT" ? paths.editCampaign(c.id) : paths.campaign(c.id)} className="block truncate font-medium text-[var(--ky-text)] hover:text-[var(--ky-primary-text)] hover:underline">
                            {c.name}
                          </Link>
                          <p className={cn("truncate text-xs", MUTED)}>{c.subject}</p>
                        </td>
                        <td className="px-3 py-3">
                          <CampaignStatus status={c.status} />
                        </td>
                        <td className="px-3 py-3 text-right tabular-nums">{num(c.totalRecipients || c.audienceCount || 0)}</td>
                        <td className="px-3 py-3 text-right tabular-nums">
                          {sent ? (
                            <>
                              {num(c.openedCount)} <span className={cn("text-xs", MUTED)}>{pct(rate(c.openedCount, base))}</span>
                            </>
                          ) : (
                            "—"
                          )}
                        </td>
                        <td className="hidden px-3 py-3 text-right tabular-nums lg:table-cell">{sent ? <>{num(c.clickedCount)} <span className={cn("text-xs", MUTED)}>{pct(rate(c.clickedCount, base))}</span></> : "—"}</td>
                        <td className="hidden px-3 py-3 text-right tabular-nums lg:table-cell">{sent ? num(c.bouncedCount) : "—"}</td>
                        <td className={cn("whitespace-nowrap px-3 py-3 text-xs", MUTED)}>{dateOf(c)}</td>
                        <td className="px-3 py-3">
                          <RowMenu c={c} busy={busy === c.id} can={can} onAct={act} onDelete={() => setDeleting(c)} paths={paths} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>

              {/* Cards on phones */}
              <ul className="divide-y divide-[var(--ky-border)] md:hidden">
                {list.docs.map((c) => (
                  <li key={c.id} className="flex items-start gap-3 p-4">
                    <Link to={c.status === "DRAFT" ? paths.editCampaign(c.id) : paths.campaign(c.id)} className="min-w-0 flex-1">
                      <p className="truncate font-medium text-[var(--ky-text)]">{c.name}</p>
                      <p className={cn("truncate text-xs", MUTED)}>{c.subject}</p>
                      <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                        <CampaignStatus status={c.status} />
                        {(c.sentCount ?? 0) > 0 && (
                          <span className={MUTED}>
                            {num(c.sentCount)} sent · {pct(rate(c.openedCount, c.deliveredCount || c.sentCount))} opened
                          </span>
                        )}
                      </div>
                      <p className={cn("mt-1 text-xs", MUTED)}>{dateOf(c)}</p>
                    </Link>
                    <RowMenu c={c} busy={busy === c.id} can={can} onAct={act} onDelete={() => setDeleting(c)} paths={paths} />
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>

        {list && list.totalPages > 1 && (
          <nav aria-label="Pages" className="mt-4 flex items-center justify-between gap-3 text-sm">
            <span className={MUTED}>
              Page {page} of {list.totalPages} · {num(list.total)} campaigns
            </span>
            <span className="flex gap-2">
              <KyraButton size="sm" variant="secondary" disabled={page <= 1} onClick={() => update({ page: String(page - 1) })}>
                Previous
              </KyraButton>
              <KyraButton size="sm" variant="secondary" disabled={page >= list.totalPages} onClick={() => update({ page: String(page + 1) })}>
                Next
              </KyraButton>
            </span>
          </nav>
        )}

        <Dialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)}>
          <DialogContent className={cn(DIALOG, "sm:max-w-md")}>
            <DialogHeader>
              <DialogTitle>Delete “{deleting?.name}”?</DialogTitle>
              <DialogDescription>Its report and recipient history are deleted too. This can't be undone.</DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <KyraButton variant="ghost" onClick={() => setDeleting(null)}>
                Keep it
              </KyraButton>
              <KyraButton variant="danger-solid" loading={busy === deleting?.id} loadingText="Deleting…" onClick={remove}>
                <Trash2 aria-hidden /> Delete
              </KyraButton>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </EmailPage>
    </FeatureGate>
  );
}

function dateOf(c: EmailCampaign & { startedAt?: string; completedAt?: string }) {
  if (c.status === "SCHEDULED" && c.scheduledAt) return `Sends ${when(c.scheduledAt)}`;
  if (c.completedAt) return `Sent ${when(c.completedAt)}`;
  if (c.startedAt) return `Started ${when(c.startedAt)}`;
  return `Created ${when(c.createdAt)}`;
}

function RowMenu({
  c,
  busy,
  can,
  onAct,
  onDelete,
  paths,
}: {
  c: EmailCampaign;
  busy: boolean;
  can: (p: string) => boolean;
  onAct: (c: EmailCampaign, a: "pause" | "resume" | "cancel" | "duplicate") => void;
  onDelete: () => void;
  paths: ReturnType<typeof emailPaths>;
}) {
  const editable = c.status === "DRAFT" || c.status === "SCHEDULED";
  const running = c.status === "SENDING" || c.status === "QUEUED";
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={`Actions for ${c.name}`}
          disabled={busy}
          className="grid size-9 place-items-center rounded-lg text-[var(--ky-text-secondary)] outline-none hover:bg-[var(--ky-bg-surface-sunken)] hover:text-[var(--ky-text)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]"
        >
          {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Ellipsis className="size-4" aria-hidden />}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48 border-[var(--ky-border)] bg-[var(--ky-bg-surface)] text-[var(--ky-text)]">
        {c.status !== "DRAFT" && (
          <DropdownMenuItem asChild>
            <Link to={paths.campaign(c.id)}>
              <BarChart3 className="size-4" aria-hidden /> View report
            </Link>
          </DropdownMenuItem>
        )}
        {editable && can(PERMISSIONS.EMAIL_MARKETING.UPDATE) && (
          <DropdownMenuItem asChild>
            <Link to={paths.editCampaign(c.id)}>
              <Pencil className="size-4" aria-hidden /> Edit
            </Link>
          </DropdownMenuItem>
        )}
        {can(PERMISSIONS.EMAIL_MARKETING.CREATE) && (
          <DropdownMenuItem onSelect={() => onAct(c, "duplicate")}>
            <Copy className="size-4" aria-hidden /> Duplicate
          </DropdownMenuItem>
        )}
        {running && can(PERMISSIONS.EMAIL_MARKETING.UPDATE) && (
          <DropdownMenuItem onSelect={() => onAct(c, "pause")}>
            <CirclePause className="size-4" aria-hidden /> Pause
          </DropdownMenuItem>
        )}
        {c.status === "PAUSED" && can(PERMISSIONS.EMAIL_MARKETING.SEND) && (
          <DropdownMenuItem onSelect={() => onAct(c, "resume")}>
            <CirclePlay className="size-4" aria-hidden /> Resume sending
          </DropdownMenuItem>
        )}
        {["SCHEDULED", "QUEUED", "PAUSED"].includes(c.status) && can(PERMISSIONS.EMAIL_MARKETING.UPDATE) && (
          <DropdownMenuItem onSelect={() => onAct(c, "cancel")}>
            <CircleSlash className="size-4" aria-hidden /> Cancel sending
          </DropdownMenuItem>
        )}
        {!running && can(PERMISSIONS.EMAIL_MARKETING.DELETE) && (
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
