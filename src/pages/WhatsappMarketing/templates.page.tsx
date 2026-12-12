import {
  CalendarDays,
  CheckCheck,
  CircleAlert,
  CircleDot,
  Clock,
  Eye,
  FileText,
  Info,
  Languages,
  Megaphone,
  MessageCircleReply,
  Plus,
  Search,
  Send,
  Star,
  Tag,
  Trophy,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";

import { KyraButton, KyraCombobox, KyraSlidingTabs, KyraTh } from "@/components/kyra";
import { WHATSAPP_PATHS } from "@/constants/routes/whatsapp.path";
import { WHATSAPP_MARKETING_PATHS } from "@/constants/routes/whatsapp-marketing.path";
import useDebounce from "@/hooks/useDebounce";
import { cn } from "@/lib/utils";
import { TemplatePreviewSheet } from "@/pages/Channels/whatsapp/settings/TemplatePreviewSheet";
import { languageLabel, TemplateStatusBadge, templateTypeLabel, titleCase } from "@/pages/Channels/whatsapp/settings/template-display";
import { whatsappTemplateService } from "@/pages/Channels/whatsapp/services/whatsapp-template.service";
import type { TTemplateCounts } from "@/pages/Channels/whatsapp/store/template-list.store";
import type { TTemplate } from "@/pages/Channels/whatsapp/types/templates";
import { PERMISSIONS, hasPermission } from "@/rbac";
import { useAuthStore } from "@/stores";
import { useAccountAccessStore } from "@/stores/account-access.store";

import { whatsappBroadcastService } from "./services/whatsapp-broadcast.service";
import type { TPagination, TTemplatePerformance } from "./types";
import { CARD, EmptyState, ErrorBanner, MUTED, MarketingPage, PageHeader, Skeleton, num, pct, when } from "./ui/wa-ui";

export const STATUS_TABS = [
  { value: "all", label: "All", count: "all" },
  { value: "approved", label: "Approved", status: "APPROVED", count: "approved" },
  { value: "pending", label: "In review", status: "PENDING", count: "pending" },
  { value: "action", label: "Needs action", status: "REJECTED,PAUSED,DISABLED", count: "actionRequired" },
  { value: "draft", label: "Drafts", status: "DRAFT", count: "draft" },
] as const satisfies readonly { value: string; label: string; status?: string; count: keyof TTemplateCounts }[];
type TTab = (typeof STATUS_TABS)[number]["value"];

const CATEGORIES = [
  { value: "", label: "All categories" },
  { value: "MARKETING", label: "Marketing" },
  { value: "UTILITY", label: "Utility" },
  { value: "AUTHENTICATION", label: "Authentication" },
];
const PAGE = 20;

type TList = { docs: TTemplate[]; total: number; totalPages: number; counts: TTemplateCounts | null };

const isApproved = (t: TTemplate) => String(t.status).toUpperCase() === "APPROVED";
/** Campaigns send Marketing templates only (WhatsApp's rule for promotional broadcasts). */
const isCampaignReady = (t: TTemplate) => isApproved(t) && String(t.category).toUpperCase() === "MARKETING";

/**
 * WhatsApp marketing › Templates (Figma N7): every template with its review status, how it did
 * in campaigns (sent, read, replies) and a one-click "Use in a campaign" for approved Marketing ones.
 */
export default function WhatsAppTemplatesPage() {
  const accountId = useAuthStore((s) => s.accountId) ?? "";
  const permissions = useAccountAccessStore((s) => s.permissions) ?? [];
  const canCampaign = hasPermission(permissions, PERMISSIONS.WHATSAPP_MARKETING.CREATE);
  const canCreate = hasPermission(permissions, PERMISSIONS.WHATSAPP.CREATE);
  const navigate = useNavigate();

  const [params, setParams] = useSearchParams();
  const tab = (STATUS_TABS.some((t) => t.value === params.get("status")) ? params.get("status") : "all") as TTab;
  const category = CATEGORIES.some((c) => c.value === params.get("category")) ? (params.get("category") ?? "") : "";
  const page = Math.max(1, Number(params.get("page")) || 1);
  const [query, setQuery] = useState(params.get("q") ?? "");
  const search = useDebounce(query.trim(), 300);

  const [list, setList] = useState<TList | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [performance, setPerformance] = useState<TTemplatePerformance[] | null>(null);
  const [preview, setPreview] = useState<TTemplate | null>(null);

  const update = useCallback(
    (next: Record<string, string | null>) => {
      const p = new URLSearchParams(params);
      for (const [k, v] of Object.entries(next)) {
        if (v == null || v === "" || (k === "status" && v === "all") || (k === "page" && v === "1")) p.delete(k);
        else p.set(k, v);
      }
      setParams(p, { replace: true });
    },
    [params, setParams],
  );

  useEffect(() => {
    if ((params.get("q") ?? "") !== search) update({ q: search || null, page: null });
    // Only react to the debounced text.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  const load = useCallback(async () => {
    if (!accountId) return;
    setState("loading");
    try {
      const status = STATUS_TABS.find((t) => t.value === tab) as { status?: string } | undefined;
      const res = await whatsappTemplateService.getTemplates(accountId, {
        status: status?.status,
        category: category || undefined,
        search: params.get("q") ?? undefined,
        page,
        limit: PAGE,
      });
      const data = res.data as unknown as { docs?: TTemplate[]; pagination?: TPagination; counts?: TTemplateCounts };
      setList({ docs: data.docs ?? [], total: data.pagination?.totalDocs ?? data.docs?.length ?? 0, totalPages: data.pagination?.totalPages ?? 1, counts: data.counts ?? null });
      setState("ready");
    } catch {
      setState("error");
    }
  }, [accountId, tab, category, params, page]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!accountId) return;
    whatsappBroadcastService.templatePerformance(accountId).then(
      (r) => setPerformance(((r.data as unknown as { docs?: TTemplatePerformance[] }).docs ?? []) as TTemplatePerformance[]),
      () => setPerformance([]),
    );
  }, [accountId]);

  const perfById = useMemo(() => new Map((performance ?? []).filter((p) => p.templateId).map((p) => [String(p.templateId), p])), [performance]);
  const used = useMemo(() => (performance ?? []).filter((p) => p.templateId && p.sent > 0), [performance]);
  const best = useMemo(() => [...used].filter((p) => p.sent >= 10).sort((a, b) => (b.readRate ?? 0) - (a.readRate ?? 0))[0] ?? null, [used]);
  const sentTotal = used.reduce((sum, p) => sum + p.sent, 0);

  const counts = list?.counts;
  const tabs = STATUS_TABS.map((t) => ({ value: t.value, label: t.label, count: counts ? counts[t.count] : null }));
  const loading = state === "loading" && !list;
  const rows = list?.docs ?? [];
  const filtered = !!(params.get("q") || category);

  const startCampaign = (t: TTemplate) => navigate(WHATSAPP_MARKETING_PATHS.campaignWithTemplate(accountId, t.id));
  const previewPerf = preview ? perfById.get(preview.id) : undefined;

  return (
    <MarketingPage>
      <div className="@container">
        <PageHeader
          eyebrow="WhatsApp marketing"
          title="Templates"
          icon={FileText}
          description="Messages WhatsApp approved for you. See how each one does and start a campaign from it."
          actions={
            canCreate && (
              <KyraButton onClick={() => navigate(WHATSAPP_PATHS.createTemplates())}>
                <Plus aria-hidden /> Create template
              </KyraButton>
            )
          }
        />

        <section aria-label="Template summary" className="mt-6 grid grid-cols-2 gap-3 @4xl:grid-cols-4 @3xl:gap-4">
          <Stat icon={CheckCheck} tone="text-emerald-500" label="Approved" value={counts ? num(counts.approved) : null} hint="Ready to send" />
          <Stat icon={Clock} tone="text-amber-500" label="In review" value={counts ? num(counts.pending) : null} hint="Usually reviewed in a day" />
          <Stat
            icon={CircleAlert}
            tone={counts?.actionRequired ? "text-rose-500" : "text-[var(--ky-text-secondary)]"}
            label="Needs action"
            value={counts ? num(counts.actionRequired) : null}
            hint={counts?.actionRequired ? "Rejected or paused" : "Nothing to fix"}
            onClick={counts?.actionRequired ? () => update({ status: "action", page: null }) : undefined}
          />
          <Stat
            icon={Trophy}
            tone="text-violet-500"
            label="Best read rate"
            value={performance ? (best ? pct(best.readRate) : "—") : null}
            hint={best ? best.name : used.length ? "Send 10+ messages to rank" : "No campaigns sent yet"}
          />
        </section>

        <section aria-label="Templates" className={cn(CARD, "mt-4 overflow-hidden")}>
          <div className="flex flex-col gap-3 p-4 @4xl:flex-row @4xl:items-center @4xl:justify-between">
            <KyraSlidingTabs label="Template status" items={tabs} value={tab} onChange={(v) => update({ status: v, page: null })} />
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <KyraCombobox
                aria-label="Category"
                options={CATEGORIES}
                value={category}
                onValueChange={(v) => update({ category: v || null, page: null })}
                className="h-10 sm:w-44"
              />
              <label className="relative block w-full sm:w-64">
                <span className="sr-only">Search templates</span>
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[var(--ky-text-secondary)]" aria-hidden />
                <input
                  type="search"
                  placeholder="Search by name"
                  value={query}
                  maxLength={100}
                  onChange={(e) => setQuery(e.target.value)}
                  className="h-10 w-full rounded-xl border border-[var(--ky-border)] bg-[var(--ky-bg-surface)] pl-9 pr-3 text-sm text-[var(--ky-text)] outline-none placeholder:text-[var(--ky-text-secondary)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]"
                />
              </label>
            </div>
          </div>

          {state === "error" && (
            <div className="px-4 pb-4">
              <ErrorBanner text={list ? "Couldn't refresh. Showing the last list loaded." : "Couldn't load your templates."} onRetry={load} />
            </div>
          )}

          {loading && (
            <div className="space-y-3 border-t border-[var(--ky-border)] p-4" aria-busy="true" aria-label="Loading templates">
              {Array.from({ length: 5 }, (_, i) => (
                <Skeleton key={i} className="h-12" />
              ))}
            </div>
          )}

          {list && rows.length === 0 && (
            <div className="border-t border-[var(--ky-border)] p-4">
              <EmptyState
                icon={FileText}
                title={filtered ? "No templates match" : tab === "all" ? "No templates yet" : "Nothing here"}
                text={
                  filtered
                    ? "Try another name or category."
                    : tab === "all"
                      ? "Campaigns need a Marketing template that WhatsApp approved. Create one and WhatsApp reviews it, usually within a day."
                      : "No templates have this status."
                }
                action={
                  !filtered && tab === "all" && canCreate ? (
                    <KyraButton onClick={() => navigate(WHATSAPP_PATHS.createTemplates())}>
                      <Plus aria-hidden /> Create template
                    </KyraButton>
                  ) : undefined
                }
              />
            </div>
          )}

          {list && rows.length > 0 && (
            <div className={cn(state === "loading" && "opacity-60 transition-opacity")}>
              {/* Phones: cards */}
              <ul className="divide-y divide-[var(--ky-border)] border-t border-[var(--ky-border)] md:hidden">
                {rows.map((t) => {
                  const p = perfById.get(t.id);
                  return (
                    <li key={t.id} className="p-4">
                      <div className="flex items-start justify-between gap-3">
                        <button type="button" onClick={() => setPreview(t)} className="min-w-0 text-left outline-none focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]">
                          <span className="block truncate text-sm font-semibold text-[var(--ky-text)]">{t.name}</span>
                          <span className={cn("mt-0.5 block text-xs", MUTED)}>
                            {titleCase(t.category)} · {languageLabel(t.language)}
                          </span>
                        </button>
                        <TemplateStatusBadge status={t.status} />
                      </div>
                      <p className={cn("mt-2 text-xs tabular-nums", MUTED)}>
                        {p ? `${num(p.campaigns)} campaigns · ${num(p.sent)} sent · ${pct(p.readRate)} read · ${pct(p.replyRate)} replied` : "Not used in a campaign yet"}
                      </p>
                      <div className="mt-3 flex gap-2">
                        <KyraButton size="sm" variant="secondary" onClick={() => setPreview(t)} aria-label={`Preview ${t.name}`}>
                          <Eye aria-hidden /> Preview
                        </KyraButton>
                        {canCampaign && isCampaignReady(t) && (
                          <KyraButton size="sm" onClick={() => startCampaign(t)}>
                            <Send aria-hidden /> Use in a campaign
                          </KyraButton>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>

              {/* Tablet and up: table */}
              <table className="hidden w-full text-sm md:table">
                <thead>
                  <tr className={cn("border-y border-[var(--ky-border)] text-left text-xs", MUTED)}>
                    <KyraTh icon={FileText} className="px-5 py-3">Template</KyraTh>
                    <KyraTh icon={Tag} className="px-3 py-3">Category</KyraTh>
                    <KyraTh icon={CircleDot} className="px-3 py-3">Status</KyraTh>
                    <KyraTh icon={Megaphone} className="hidden px-3 py-3 text-right lg:table-cell">Campaigns</KyraTh>
                    <KyraTh icon={Send} className="px-3 py-3 text-right">Sent</KyraTh>
                    <KyraTh icon={Eye} className="px-3 py-3 text-right">Read</KyraTh>
                    <KyraTh icon={MessageCircleReply} className="px-3 py-3 text-right">Replied</KyraTh>
                    <KyraTh icon={CalendarDays} className="hidden px-3 py-3 xl:table-cell">Last used</KyraTh>
                    <th className="px-5 py-3">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--ky-border)]">
                  {rows.map((t) => {
                    const p = perfById.get(t.id);
                    return (
                      <tr key={t.id} className="text-[var(--ky-text-secondary)] transition-colors hover:bg-[var(--ky-bg-surface-sunken)]">
                        <td className="max-w-[280px] px-5 py-3.5">
                          <button type="button" onClick={() => setPreview(t)} className="block max-w-full text-left outline-none focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]">
                            <span className="flex items-center gap-1.5 font-semibold text-[var(--ky-text)]">
                              <span className="truncate">{t.name}</span>
                              {t.isFavourite && <Star className="size-3.5 shrink-0 fill-[var(--ky-warning)] text-[var(--ky-warning)]" aria-label="Favourite" />}
                            </span>
                            <span className="mt-0.5 flex items-center gap-1 text-xs">
                              <Languages className="size-3" aria-hidden /> {languageLabel(t.language)} · {templateTypeLabel(t.components)}
                            </span>
                          </button>
                        </td>
                        <td className="px-3 py-3.5">{titleCase(t.category)}</td>
                        <td className="px-3 py-3.5">
                          <TemplateStatusBadge status={t.status} />
                        </td>
                        <td className="hidden px-3 py-3.5 text-right tabular-nums lg:table-cell">{p ? num(p.campaigns) : "—"}</td>
                        <td className="px-3 py-3.5 text-right tabular-nums text-[var(--ky-text)]">{p ? num(p.sent) : "—"}</td>
                        <td className="px-3 py-3.5 text-right tabular-nums">
                          <RateCell value={p?.readRate} count={p?.read} />
                        </td>
                        <td className="px-3 py-3.5 text-right tabular-nums">
                          <RateCell value={p?.replyRate} count={p?.replied} />
                        </td>
                        <td className="hidden whitespace-nowrap px-3 py-3.5 xl:table-cell">{p?.lastUsedAt ? when(p.lastUsedAt) : "Never"}</td>
                        <td className="px-5 py-3.5">
                          <div className="flex items-center justify-end gap-1.5">
                            <KyraButton size="icon-sm" variant="ghost" onClick={() => setPreview(t)} aria-label={`Preview ${t.name}`} title="Preview">
                              <Eye aria-hidden />
                            </KyraButton>
                            {canCampaign && isCampaignReady(t) && (
                              <KyraButton size="sm" variant="secondary" onClick={() => startCampaign(t)}>
                                <Send aria-hidden /> Use
                              </KyraButton>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>

              <div className={cn("flex flex-wrap items-center justify-between gap-3 border-t border-[var(--ky-border)] px-5 py-3.5 text-[13px]", MUTED)}>
                <span>
                  {list.totalPages > 1 ? `Page ${page} of ${list.totalPages} · ` : ""}
                  {num(list.total)} {list.total === 1 ? "template" : "templates"}
                  {sentTotal > 0 && ` · ${num(sentTotal)} campaign messages sent with templates`}
                </span>
                {list.totalPages > 1 && (
                  <span className="flex gap-2">
                    <KyraButton size="sm" variant="secondary" disabled={page <= 1} onClick={() => update({ page: String(page - 1) })}>
                      Previous
                    </KyraButton>
                    <KyraButton size="sm" variant="secondary" disabled={page >= list.totalPages} onClick={() => update({ page: String(page + 1) })}>
                      Next
                    </KyraButton>
                  </span>
                )}
              </div>
            </div>
          )}
        </section>

        <p className={cn("mt-4 flex items-start gap-1.5 text-xs", MUTED)}>
          <Info className="size-3.5 shrink-0" aria-hidden /> Campaigns can only use approved Marketing templates. Utility and Authentication templates are for chats and alerts.
        </p>
      </div>

      <TemplatePreviewSheet
        template={preview}
        onClose={() => setPreview(null)}
        actions={
          preview && canCampaign && isCampaignReady(preview) ? (
            <KyraButton asChild>
              <Link to={WHATSAPP_MARKETING_PATHS.campaignWithTemplate(accountId, preview.id)}>
                <Send aria-hidden /> Use in a campaign
              </Link>
            </KyraButton>
          ) : undefined
        }
      >
        {preview && (
          <div className="mt-6">
            <h3 className="text-[15px] font-semibold">Campaign results</h3>
            {previewPerf && previewPerf.sent > 0 ? (
              <dl className="mt-3 grid grid-cols-2 gap-3">
                {[
                  ["Campaigns", num(previewPerf.campaigns)],
                  ["Sent", num(previewPerf.sent)],
                  ["Delivered", pct(previewPerf.deliveredRate)],
                  ["Read", pct(previewPerf.readRate)],
                  ["Replied", pct(previewPerf.replyRate)],
                  ["Failed", pct(previewPerf.failRate)],
                ].map(([label, value]) => (
                  <div key={label} className="rounded-xl border border-[var(--ky-border)] px-3 py-2.5">
                    <dt className={cn("text-xs", MUTED)}>{label}</dt>
                    <dd className="mt-0.5 text-sm font-semibold tabular-nums">{value}</dd>
                  </div>
                ))}
              </dl>
            ) : (
              <p className={cn("mt-2 text-sm", MUTED)}>
                {isCampaignReady(preview) ? "Not used in a campaign yet." : isApproved(preview) ? "Only Marketing templates can be used in campaigns." : "Usable in campaigns once WhatsApp approves it."}
              </p>
            )}
          </div>
        )}
      </TemplatePreviewSheet>
    </MarketingPage>
  );
}

function Stat({ icon: Icon, tone, label, value, hint, onClick }: { icon: typeof FileText; tone: string; label: string; value: string | null; hint: string; onClick?: () => void }) {
  const body = (
    <>
      <span className="flex items-center gap-2 text-xs font-medium text-[var(--ky-text-secondary)]">
        <Icon className={cn("size-4", tone)} aria-hidden /> {label}
      </span>
      {value == null ? <Skeleton className="mt-2 h-7 w-16" /> : <span className="mt-1.5 block text-2xl font-semibold tabular-nums text-[var(--ky-text)]">{value}</span>}
      <span className={cn("mt-1 block truncate text-xs", MUTED)} title={hint}>
        {hint}
      </span>
    </>
  );
  return onClick ? (
    <button type="button" onClick={onClick} className={cn(CARD, "min-w-0 p-4 text-left outline-none transition-colors hover:bg-[var(--ky-bg-surface-sunken)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)] sm:p-5")}>
      {body}
    </button>
  ) : (
    <div className={cn(CARD, "min-w-0 p-4 sm:p-5")}>{body}</div>
  );
}

function RateCell({ value, count }: { value?: number | null; count?: number }) {
  if (value == null) return <span>—</span>;
  return (
    <span className="inline-flex flex-col items-end leading-tight">
      <span className="font-medium text-[var(--ky-text)]">{pct(value)}</span>
      <span className="text-[11px]">{num(count ?? 0)}</span>
    </span>
  );
}
