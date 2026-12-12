import {
  AlertTriangle,
  ArrowLeft,
  BarChart3,
  CirclePause,
  CirclePlay,
  CircleSlash,
  Ellipsis,
  Filter,
  Pencil,
  RefreshCw,
  Download,
  RotateCcw,
  Search,
  Target,
  UsersRound,
} from "lucide-react";
import { enqueueSnackbar } from "notistack";
import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";

import { KyraButton } from "@/components/kyra";
import { FeatureGate } from "@/components/subscription/FeatureGate";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { WHATSAPP_MARKETING_PATHS } from "@/constants/routes/whatsapp-marketing.path";
import { FEATURE } from "@/constants/subscription.constant";
import useDebounce from "@/hooks/useDebounce";
import { cn } from "@/lib/utils";
import { PERMISSIONS, hasPermission } from "@/rbac";
import { useAuthStore } from "@/stores";
import { useAccountAccessStore } from "@/stores/account-access.store";
import type { ApiError } from "@/types";
import { formatPhone } from "@/utils/phone.utils";

import { whatsappBroadcastService } from "./services/whatsapp-broadcast.service";
import type { TCampaignAnalytics, TPagination, TRecipient, TRetargetSegment } from "./types";
import { CARD, Card, CampaignStatus, EmptyState, ErrorBanner, INPUT, MUTED, MarketingPage, PageHeader, Pill, SEGMENT_TEXT, Skeleton, day, money, num, pct, when } from "./ui/wa-ui";

const toast = (message: string, variant: "success" | "error" | "info" = "success") => enqueueSnackbar(message, { variant });
const RUNNING = ["QUEUED", "SENDING"];
const RECIPIENT_TABS = [
  { value: "ALL", label: "All" },
  { value: "READ", label: "Read" },
  { value: "DELIVERED", label: "Delivered" },
  { value: "SENT", label: "Sent" },
  { value: "FAILED", label: "Failed" },
  { value: "OPTED_OUT", label: "Opted out" },
] as const;

const RECIPIENT_STATUS: Record<string, { label: string; tone: "neutral" | "info" | "success" | "warning" | "danger" | "brand" }> = {
  PENDING: { label: "Waiting", tone: "neutral" },
  QUEUED: { label: "Sending", tone: "info" },
  SENT: { label: "Sent", tone: "info" },
  DELIVERED: { label: "Delivered", tone: "brand" },
  READ: { label: "Read", tone: "success" },
  FAILED: { label: "Failed", tone: "danger" },
  SKIPPED: { label: "Skipped", tone: "neutral" },
  OPTED_OUT: { label: "Opted out", tone: "warning" },
};

/** Funnel bar colours: brand → info → success → violet (same in light and dark). */
const FUNNEL = [
  { key: "sent", label: "Sent", color: "var(--ky-brand-solid)" },
  { key: "delivered", label: "Delivered", color: "var(--ky-info)" },
  { key: "read", label: "Read", color: "var(--ky-success)" },
  { key: "replied", label: "Replied", color: "#8b5cf6" },
] as const;

/** WhatsApp campaign report (Figma N7): funnel, failure reasons, recipients, retry and follow-ups. */
const WhatsAppCampaignDetailPage = () => {
  const { campaignId = "" } = useParams();
  const accountId = useAuthStore((s) => s.accountId) ?? "";
  const permissions = useAccountAccessStore((s) => s.permissions) ?? [];
  const can = (p: string) => hasPermission(permissions, p);
  const navigate = useNavigate();
  const [data, setData] = useState<TCampaignAnalytics | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "error" | "missing">("loading");
  const [busy, setBusy] = useState<string | null>(null);
  const workspace = useAuthStore((s) => s.accountName) ?? "";

  /** PDF of this campaign: numbers, failure reasons and up to 2,000 recipients (failed first). */
  const exportPdf = async () => {
    if (!data) return;
    setBusy("pdf");
    try {
      const rows: TRecipient[] = [];
      for (let page = 1; page <= 20; page += 1) {
        const res = await whatsappBroadcastService.recipients(accountId, campaignId, { page, limit: 100 });
        const docs = (res.data?.docs ?? []) as TRecipient[];
        rows.push(...docs);
        const pages = Number(res.data?.pagination?.totalPages ?? 1);
        if (!docs.length || page >= pages) break;
      }
      const { downloadCampaignReport } = await import("./ui/wa-report");
      await downloadCampaignReport(data, rows, workspace);
    } catch {
      enqueueSnackbar("Couldn't make the PDF. Try again.", { variant: "error" });
    } finally {
      setBusy(null);
    }
  };

  const load = useCallback(
    async (quiet = false) => {
      if (!accountId || !campaignId) return;
      if (!quiet) setState((s) => (s === "ready" ? s : "loading"));
      try {
        const res = await whatsappBroadcastService.analytics(accountId, campaignId);
        setData(res.data?.doc as TCampaignAnalytics);
        setState("ready");
      } catch (e) {
        if (!quiet) setState((e as ApiError)?.status === 404 ? "missing" : "error");
      }
    },
    [accountId, campaignId],
  );

  useEffect(() => {
    void load();
  }, [load]);

  const campaign = data?.campaign;
  const running = !!campaign && RUNNING.includes(campaign.status);

  // Live numbers while it's sending.
  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => void load(true), 10_000);
    return () => window.clearInterval(timer);
  }, [running, load]);

  const run = async (key: string, fn: () => Promise<unknown>, success: string) => {
    setBusy(key);
    try {
      await fn();
      toast(success);
      await load(true);
    } catch (e) {
      toast((e as ApiError)?.message || "That didn't work. Try again.", "error");
    } finally {
      setBusy(null);
    }
  };

  const retarget = async (segment: TRetargetSegment) => {
    setBusy(`retarget-${segment}`);
    try {
      const res = await whatsappBroadcastService.retarget(accountId, campaignId, segment);
      const draft = res.data?.doc as { id: string; segmentCount?: number };
      toast(`Follow-up draft created for ${num(draft.segmentCount ?? 0)} people. Check it and send.`);
      navigate(WHATSAPP_MARKETING_PATHS.editCampaign(accountId, String(draft.id)));
    } catch (e) {
      toast((e as ApiError)?.message || "Couldn't create the follow-up.", "error");
    } finally {
      setBusy(null);
    }
  };

  const retry = async () => {
    setBusy("retry");
    try {
      const res = await whatsappBroadcastService.resend(accountId, campaignId);
      const doc = res.data?.doc as { id: string };
      toast("Retrying the failed messages");
      navigate(WHATSAPP_MARKETING_PATHS.campaign(accountId, String(doc.id)));
    } catch (e) {
      toast((e as ApiError)?.message || "Couldn't retry.", "error");
    } finally {
      setBusy(null);
    }
  };

  const finished = !!campaign && ["COMPLETED", "FAILED"].includes(campaign.status);
  const segments = data?.segments;
  const subtitle = campaign
    ? [campaign.templateName?.replace(/_/g, " "), campaign.completedAt ? `Completed ${day(campaign.completedAt)}` : campaign.scheduledAt && campaign.status === "SCHEDULED" ? `Sends ${when(campaign.scheduledAt)}` : campaign.startedAt ? `Started ${when(campaign.startedAt)}` : `Created ${day(campaign.createdAt)}`]
        .filter(Boolean)
        .join(" · ")
    : "";

  return (
    <FeatureGate feature={FEATURE.WHATSAPP_MESSAGING}>
      <MarketingPage>
        <PageHeader
          eyebrow="WhatsApp marketing"
          title={campaign?.name ?? "Campaign report"}
          icon={BarChart3}
          description={
            campaign ? (
              <span className="inline-flex flex-wrap items-center gap-2">
                <CampaignStatus status={campaign.status} /> {subtitle}
              </span>
            ) : undefined
          }
          back={
            <Link to={WHATSAPP_MARKETING_PATHS.campaigns(accountId)} className={cn("mb-3 inline-flex items-center gap-1.5 text-xs font-medium hover:text-[var(--ky-text)]", MUTED)}>
              <ArrowLeft className="size-3.5" aria-hidden /> Campaigns
            </Link>
          }
          actions={
            campaign && (
              <>
                {finished && can(PERMISSIONS.WHATSAPP_MARKETING.CREATE) && (
                  <KyraButton onClick={() => retarget("unread")} loading={busy === "retarget-unread"} loadingText="Creating…" disabled={!!busy || !segments?.unread}>
                    <Target aria-hidden /> Retarget unread{segments?.unread ? ` (${num(segments.unread)})` : ""}
                  </KyraButton>
                )}
                {finished && can(PERMISSIONS.WHATSAPP_MARKETING.SEND) && (
                  <KyraButton variant="secondary" onClick={retry} loading={busy === "retry"} loadingText="Retrying…" disabled={!!busy || !segments?.failed}>
                    <RotateCcw aria-hidden /> Retry failures{segments?.failed ? ` (${num(segments.failed)})` : ""}
                  </KyraButton>
                )}
                {campaign.status === "SCHEDULED" && can(PERMISSIONS.WHATSAPP_MARKETING.UPDATE) && (
                  <KyraButton variant="secondary" asChild>
                    <Link to={WHATSAPP_MARKETING_PATHS.editCampaign(accountId, campaign.id)}>
                      <Pencil aria-hidden /> Edit
                    </Link>
                  </KyraButton>
                )}
                {running && can(PERMISSIONS.WHATSAPP_MARKETING.UPDATE) && (
                  <KyraButton variant="secondary" onClick={() => run("pause", () => whatsappBroadcastService.pause(accountId, campaign.id), "Paused")} loading={busy === "pause"} disabled={!!busy}>
                    <CirclePause aria-hidden /> Pause
                  </KyraButton>
                )}
                {campaign.status === "PAUSED" && can(PERMISSIONS.WHATSAPP_MARKETING.SEND) && (
                  <KyraButton onClick={() => run("resume", () => whatsappBroadcastService.sendNow(accountId, campaign.id), "Sending again")} loading={busy === "resume"} disabled={!!busy}>
                    <CirclePlay aria-hidden /> Resume
                  </KyraButton>
                )}
                {["SCHEDULED", "QUEUED", "PAUSED"].includes(campaign.status) && can(PERMISSIONS.WHATSAPP_MARKETING.UPDATE) && (
                  <KyraButton variant="ghost" onClick={() => run("cancel", () => whatsappBroadcastService.cancel(accountId, campaign.id), "Cancelled")} loading={busy === "cancel"} disabled={!!busy}>
                    <CircleSlash aria-hidden /> Cancel
                  </KyraButton>
                )}
                {finished && can(PERMISSIONS.WHATSAPP_MARKETING.CREATE) && (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <KyraButton variant="ghost" size="icon" aria-label="More follow-ups" disabled={!!busy}>
                        <Ellipsis aria-hidden />
                      </KyraButton>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-64 border-[var(--ky-border)] bg-[var(--ky-bg-surface)] text-[var(--ky-text)]">
                      {(Object.keys(SEGMENT_TEXT) as TRetargetSegment[]).map((segment) => (
                        <DropdownMenuItem key={segment} disabled={!segments?.[segment]} onSelect={() => retarget(segment)}>
                          <Target className="size-4" aria-hidden />
                          <span className="flex-1">Follow up: {SEGMENT_TEXT[segment].label.toLowerCase()}</span>
                          <span className={cn("text-xs tabular-nums", MUTED)}>{num(segments?.[segment] ?? 0)}</span>
                        </DropdownMenuItem>
                      ))}
                    </DropdownMenuContent>
                  </DropdownMenu>
                )}
                <KyraButton variant="secondary" onClick={exportPdf} loading={busy === "pdf"} loadingText="Making PDF…" disabled={!!busy}>
                  <Download aria-hidden /> PDF
                </KyraButton>
                <KyraButton variant="ghost" size="icon" aria-label="Refresh" onClick={() => load(true)} disabled={!!busy}>
                  <RefreshCw aria-hidden />
                </KyraButton>
              </>
            )
          }
        />

        {state === "loading" && (
          <div className="mt-6 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
            <Skeleton className="h-64" />
            <Skeleton className="h-64" />
            <Skeleton className="h-72 lg:col-span-2" />
          </div>
        )}
        {state === "error" && (
          <div className="mt-6">
            <ErrorBanner text="Couldn't load this campaign's report." onRetry={() => load()} />
          </div>
        )}
        {state === "missing" && (
          <div className="mt-6">
            <EmptyState icon={AlertTriangle} title="Campaign not found" text="It may have been deleted, or it belongs to another workspace." action={<KyraButton asChild size="sm"><Link to={WHATSAPP_MARKETING_PATHS.campaigns(accountId)}>Back to campaigns</Link></KyraButton>} />
          </div>
        )}

        {state === "ready" && data && campaign && (
          <>
            {running && (
              <p className={cn("mt-4 flex items-center gap-2 text-sm", MUTED)} role="status">
                <RefreshCw className="size-4 animate-spin" aria-hidden /> Sending to {num(campaign.totalRecipients || campaign.eligibleCount)} people. Numbers update every 10 seconds.
              </p>
            )}
            <div className="mt-6 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
              <Card title="Sent → Delivered → Read → Replied" icon={BarChart3}>
                <Funnel data={data} />
              </Card>
              <Card title="Failure reasons" icon={AlertTriangle}>
                {data.failureReasons.length ? (
                  <ul className="divide-y divide-[var(--ky-border)]">
                    {data.failureReasons.map((r) => (
                      <li key={r.group} className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0">
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-[var(--ky-text)]">{r.label}</p>
                          <p className={cn("mt-0.5 text-xs", MUTED)}>{r.hint}</p>
                        </div>
                        <div className="flex shrink-0 flex-col items-end gap-1">
                          <span className="text-sm font-semibold tabular-nums text-[var(--ky-text)]">{num(r.count)}</span>
                          {r.retryable ? <Pill tone="info">Can retry</Pill> : <Pill>Won't retry</Pill>}
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className={cn("text-sm", MUTED)}>{campaign.sentCount ? "No failed messages. 🎉" : "Nothing sent yet."}</p>
                )}
              </Card>
            </div>
            <Recipients accountId={accountId} campaignId={campaign.id} refreshKey={`${campaign.sentCount}-${campaign.deliveredCount}-${campaign.readCount}-${campaign.failedCount}`} />
          </>
        )}
      </MarketingPage>
    </FeatureGate>
  );
};

function Funnel({ data }: { data: TCampaignAnalytics }) {
  const f = data.funnel;
  const top = f.sent || 0;
  const c = data.campaign;
  return (
    <div>
      <div className="flex items-baseline gap-2">
        <span className="text-3xl font-semibold tabular-nums text-[var(--ky-text)]">{num(top)}</span>
        <span className={cn("text-sm", MUTED)}>messages sent</span>
      </div>
      <ul className="mt-4 space-y-3">
        {FUNNEL.map((step, i) => {
          const value = f[step.key];
          const share = top ? (100 * value) / top : 0;
          const prev = i === 0 ? null : f[FUNNEL[i - 1].key];
          const drop = prev ? (100 * (prev - value)) / prev : null;
          return (
            <li key={step.key}>
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="text-[var(--ky-text)]">{step.label}</span>
                <span className="tabular-nums text-[var(--ky-text)]">
                  {num(value)} <span className={cn("ml-1 text-xs", MUTED)}>{pct(share)}</span>
                  {drop !== null && drop > 0 && <span className="ml-2 text-xs text-[var(--ky-danger)]">−{pct(drop)}</span>}
                </span>
              </div>
              <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-[var(--ky-bg-surface-sunken)]" aria-hidden>
                <div className="mx-auto h-full rounded-full transition-[width] duration-500" style={{ width: `${Math.max(value ? 2 : 0, share)}%`, background: step.color }} />
              </div>
            </li>
          );
        })}
      </ul>
      <dl className="mt-5 grid grid-cols-3 gap-3 border-t border-[var(--ky-border)] pt-4 text-sm">
        <div>
          <dt className={cn("text-xs", MUTED)}>Failed</dt>
          <dd className="mt-0.5 font-semibold tabular-nums text-[var(--ky-text)]">{num(c.failedCount)}</dd>
        </div>
        <div>
          <dt className={cn("text-xs", MUTED)}>Opted out</dt>
          <dd className="mt-0.5 font-semibold tabular-nums text-[var(--ky-text)]">{num(c.optedOutCount)}</dd>
        </div>
        <div>
          <dt className={cn("text-xs", MUTED)}>Est. cost</dt>
          <dd className="mt-0.5 font-semibold tabular-nums text-[var(--ky-text)]">{money(data.cost.total, data.cost.currency)}</dd>
        </div>
      </dl>
    </div>
  );
}

function Recipients({ accountId, campaignId, refreshKey }: { accountId: string; campaignId: string; refreshKey: string }) {
  const [status, setStatus] = useState<(typeof RECIPIENT_TABS)[number]["value"]>("ALL");
  const [query, setQuery] = useState("");
  const search = useDebounce(query, 300);
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<{ docs: TRecipient[]; total: number; totalPages: number } | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");

  const load = useCallback(async () => {
    setState("loading");
    try {
      const res = await whatsappBroadcastService.recipients(accountId, campaignId, { page, limit: 25, status, search: search || undefined });
      const data = res.data as unknown as { docs?: TRecipient[]; pagination?: TPagination };
      setRows({ docs: data.docs ?? [], total: data.pagination?.totalDocs ?? 0, totalPages: data.pagination?.totalPages ?? 1 });
      setState("ready");
    } catch {
      setState("error");
    }
  }, [accountId, campaignId, page, status, search]);

  useEffect(() => {
    void load();
  }, [load, refreshKey]);

  useEffect(() => setPage(1), [status, search]);

  return (
    <section aria-label="Recipients" className={cn(CARD, "mt-4 min-w-0")}>
      <div className="flex flex-col gap-3 px-4 pt-4 sm:px-5 sm:pt-5 lg:flex-row lg:items-center lg:justify-between">
        <h2 className="flex items-center gap-2 text-[15px] font-semibold text-[var(--ky-text)]">
          <UsersRound className="size-4 text-[var(--ky-text-secondary)]" aria-hidden /> Recipients
          {rows && <span className={cn("text-sm font-normal", MUTED)}>{num(rows.total)}</span>}
        </h2>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div role="tablist" aria-label="Recipient status" className="-mx-1 flex gap-1 overflow-x-auto px-1">
            <Filter className="my-auto mr-1 size-4 shrink-0 text-[var(--ky-text-secondary)]" aria-hidden />
            {RECIPIENT_TABS.map((t) => (
              <button
                key={t.value}
                type="button"
                role="tab"
                aria-selected={status === t.value}
                onClick={() => setStatus(t.value)}
                className={cn(
                  "h-8 shrink-0 rounded-lg px-2.5 text-xs font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]",
                  status === t.value ? "bg-[var(--ky-primary-subtle)] text-[var(--ky-primary-text)]" : "text-[var(--ky-text-secondary)] hover:bg-[var(--ky-bg-surface-sunken)] hover:text-[var(--ky-text)]",
                )}
              >
                {t.label}
              </button>
            ))}
          </div>
          <label className="relative block w-full sm:w-56">
            <span className="sr-only">Search recipients</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[var(--ky-text-secondary)]" aria-hidden />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Name or number" className={cn(INPUT, "h-9 pl-9")} />
          </label>
        </div>
      </div>

      <div className={cn("p-4 sm:p-5", state === "loading" && rows && "opacity-60")}>
        {state === "error" && <ErrorBanner text="Couldn't load recipients." onRetry={load} />}
        {state === "loading" && !rows && (
          <div className="space-y-2">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-12" />
            ))}
          </div>
        )}
        {rows && !rows.docs.length && state !== "error" && <p className={cn("py-6 text-center text-sm", MUTED)}>{search || status !== "ALL" ? "Nobody matches." : "Recipients appear once sending starts."}</p>}
        {rows && rows.docs.length > 0 && (
          <ul className="divide-y divide-[var(--ky-border)]">
            {rows.docs.map((r) => {
              const s = RECIPIENT_STATUS[r.status] ?? { label: r.status, tone: "neutral" as const };
              const at = r.repliedAt || r.readAt || r.deliveredAt || r.sentAt || r.failedAt;
              return (
                <li key={r.id} className="flex flex-wrap items-start gap-x-3 gap-y-1 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-[var(--ky-text)]">{r.name || "No name"}</p>
                    <p className={cn("truncate text-xs tabular-nums", MUTED)}>{formatPhone(`+${String(r.phone).replace(/^\+/, "")}`)}</p>
                    {r.status === "FAILED" && (
                      <p className="mt-1 text-xs text-[var(--ky-danger)]" title={r.error}>
                        {r.reason?.label ?? "Failed"}
                        {r.error ? ` · ${r.error}` : ""}
                      </p>
                    )}
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <span className="flex gap-1">
                      <Pill tone={s.tone}>{s.label}</Pill>
                      {r.repliedAt && <Pill tone="success">Replied</Pill>}
                    </span>
                    {at && <span className={cn("text-xs", MUTED)}>{when(at)}</span>}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        {rows && rows.totalPages > 1 && (
          <nav aria-label="Recipient pages" className="mt-4 flex items-center justify-between gap-3 text-sm">
            <span className={MUTED}>
              Page {page} of {rows.totalPages}
            </span>
            <span className="flex gap-2">
              <KyraButton size="sm" variant="secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}>
                Previous
              </KyraButton>
              <KyraButton size="sm" variant="secondary" disabled={page >= rows.totalPages} onClick={() => setPage(page + 1)}>
                Next
              </KyraButton>
            </span>
          </nav>
        )}
      </div>
    </section>
  );
}

export default WhatsAppCampaignDetailPage;
