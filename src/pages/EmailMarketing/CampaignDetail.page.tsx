import { ArrowLeft, AtSign, BarChart3, CircleAlert, CircleDot, CirclePause, CirclePlay, CircleSlash, Download, Eye, FileText, Info, Link2, MailCheck, MailOpen, MailX, Monitor, MonitorSmartphone, MousePointerClick, Pencil, Search, Send, Server, ShieldAlert, Smartphone, Tablet, Tag, User, UserMinus, Users } from "lucide-react";
import { enqueueSnackbar } from "notistack";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { EmailPreviewFrame } from "@/components/email/editor/rich-email-editor";
import { KyraButton, KyraTh } from "@/components/kyra";
import { FeatureGate } from "@/components/subscription/FeatureGate";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { FEATURE } from "@/constants/subscription.constant";
import useDebounce from "@/hooks/useDebounce";
import { cn } from "@/lib/utils";
import { KpiCard } from "@/pages/Dashboard/home/components/kpi-card";
import { PERMISSIONS, hasPermission } from "@/rbac";
import { useAuthStore } from "@/stores";
import { useAccountAccessStore } from "@/stores/account-access.store";
import type { ApiError } from "@/types";

import { emailPaths } from "./email-paths";
import { emailMarketingService } from "./services/email-marketing.service";
import { emailPlusApi, type TCampaignReport, type TRecipientRow, type TRecipientTimeline } from "./services/email-plus.api";
import { downloadEmailCampaignReport } from "./ui/email-report";
import { CARD, Card, CampaignStatus, EmailPage, EmptyState, ErrorBanner, INPUT, MeterRow, MUTED, PageHeader, Pill, Skeleton, num, pct, when } from "./ui/email-ui";

type TTab = "overview" | "recipients" | "bounces" | "email";
const TABS: { key: TTab; label: string; icon: typeof BarChart3 }[] = [
  { key: "overview", label: "Overview", icon: BarChart3 },
  { key: "recipients", label: "Recipients", icon: Users },
  { key: "bounces", label: "Bounces", icon: ShieldAlert },
  { key: "email", label: "Email", icon: Eye },
];
const FILTERS = [
  { key: "", label: "All" },
  { key: "opened", label: "Opened" },
  { key: "clicked", label: "Clicked" },
  { key: "not_opened", label: "Not opened" },
  { key: "bounced", label: "Bounced" },
  { key: "unsubscribed", label: "Unsubscribed" },
  { key: "failed", label: "Not sent" },
] as const;
const LIVE = ["SENDING", "QUEUED"];
const toast = (m: string, v: "success" | "error" = "success") => enqueueSnackbar(m, { variant: v });

/** One campaign: results, people, bounces and the email itself. Refreshes itself while sending. */
export default function CampaignReportPage() {
  const { campaignId = "" } = useParams();
  const accountId = useAuthStore((s) => s.accountId) ?? "";
  const permissions = useAccountAccessStore((s) => s.permissions) ?? [];
  const can = (p: string) => hasPermission(permissions, p);
  const paths = emailPaths(accountId);
  const [params, setParams] = useSearchParams();
  const tab = (TABS.some((t) => t.key === params.get("tab")) ? params.get("tab") : "overview") as TTab;
  const [report, setReport] = useState<TCampaignReport | null>(null);
  const [exporting, setExporting] = useState(false);
  const workspace = useAuthStore((s) => s.accountName) ?? "";
  const exportPdf = async () => {
    if (!report) return;
    setExporting(true);
    try {
      await downloadEmailCampaignReport(report, workspace);
    } catch {
      enqueueSnackbar("Couldn't create the PDF. Try again.", { variant: "error" });
    } finally {
      setExporting(false);
    }
  };
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [busy, setBusy] = useState(false);

  const setTab = (t: TTab, extra?: Record<string, string>) => {
    const p = new URLSearchParams(params);
    if (t === "overview") p.delete("tab");
    else p.set("tab", t);
    for (const [k, v] of Object.entries(extra ?? {})) p.set(k, v);
    setParams(p, { replace: true });
  };

  const load = useCallback(async () => {
    if (!accountId || !campaignId) return;
    setState((s) => (s === "ready" ? "ready" : "loading"));
    try {
      setReport((await emailPlusApi.report(accountId, campaignId)).data.doc);
      setState("ready");
    } catch {
      setState("error");
    }
  }, [accountId, campaignId]);
  useEffect(() => {
    void load();
  }, [load]);

  const status = String(report?.campaign.status ?? "");
  useEffect(() => {
    if (!LIVE.includes(status)) return;
    const t = window.setInterval(() => void load(), 15_000);
    return () => window.clearInterval(t);
  }, [status, load]);

  const act = async (action: "pause" | "resume" | "cancel") => {
    if (action === "cancel" && !window.confirm("Stop this campaign? People who haven't got it yet won't.")) return;
    setBusy(true);
    try {
      if (action === "pause") await emailMarketingService.pause(accountId, campaignId);
      if (action === "resume") await emailMarketingService.sendNow(accountId, campaignId);
      if (action === "cancel") await emailMarketingService.cancel(accountId, campaignId);
      toast(action === "pause" ? "Paused" : action === "resume" ? "Sending again" : "Cancelled");
      await load();
    } catch (e) {
      toast((e as ApiError)?.message || "That didn't work.", "error");
    } finally {
      setBusy(false);
    }
  };

  const exportCsv = async () => {
    try {
      await emailPlusApi.download(emailPlusApi.recipientsExportPath(accountId, campaignId), "recipients.csv");
    } catch {
      toast("Couldn't download the file.", "error");
    }
  };

  const c = report?.campaign;
  const sentAt = c?.completedAt || c?.startedAt;

  return (
    <FeatureGate feature={FEATURE.EMAIL_MARKETING}>
      <EmailPage>
        <PageHeader
          title={c ? c.name : state === "error" ? "Campaign" : "Loading…"}
          icon={BarChart3}
          description={
            c && (
              <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <CampaignStatus status={status} />
                <span className="truncate">“{c.subject}”</span>
                {sentAt ? <span>· Sent {when(sentAt)}</span> : c.scheduledAt ? <span>· Sends {when(c.scheduledAt)}</span> : null}
              </span>
            )
          }
          back={
            <Link to={paths.campaigns} className={cn("mb-3 inline-flex items-center gap-1.5 text-xs font-medium hover:text-[var(--ky-text)]", MUTED)}>
              <ArrowLeft className="size-3.5" aria-hidden /> Campaigns
            </Link>
          }
          actions={
            c && (
              <>
                {["DRAFT", "SCHEDULED"].includes(status) && can(PERMISSIONS.EMAIL_MARKETING.UPDATE) && (
                  <KyraButton asChild variant="secondary">
                    <Link to={paths.editCampaign(campaignId)}>
                      <Pencil aria-hidden /> Edit
                    </Link>
                  </KyraButton>
                )}
                {LIVE.includes(status) && can(PERMISSIONS.EMAIL_MARKETING.UPDATE) && (
                  <KyraButton variant="secondary" onClick={() => void act("pause")} disabled={busy}>
                    <CirclePause aria-hidden /> Pause
                  </KyraButton>
                )}
                {status === "PAUSED" && can(PERMISSIONS.EMAIL_MARKETING.SEND) && (
                  <KyraButton onClick={() => void act("resume")} disabled={busy}>
                    <CirclePlay aria-hidden /> Resume
                  </KyraButton>
                )}
                {["SCHEDULED", "QUEUED", "PAUSED"].includes(status) && can(PERMISSIONS.EMAIL_MARKETING.UPDATE) && (
                  <KyraButton variant="ghost" onClick={() => void act("cancel")} disabled={busy}>
                    <CircleSlash aria-hidden /> Cancel
                  </KyraButton>
                )}
                {report.totals.sent > 0 && (
                  <>
                    <KyraButton variant="secondary" onClick={() => void exportPdf()} loading={exporting} loadingText="Preparing…">
                      <FileText aria-hidden /> Download PDF
                    </KyraButton>
                    <KyraButton variant="secondary" onClick={() => void exportCsv()}>
                      <Download aria-hidden /> Export
                    </KyraButton>
                  </>
                )}
              </>
            )
          }
        />

        {state === "error" && (
          <div className="mt-4">
            <ErrorBanner text={report ? "Couldn't refresh the numbers." : "Couldn't load this campaign."} onRetry={load} />
          </div>
        )}
        {LIVE.includes(status) && (
          <p className="mt-4 flex items-center gap-2 rounded-xl bg-[var(--ky-primary-subtle)] px-4 py-2.5 text-sm text-[var(--ky-primary-text)]" role="status">
            <Send className="size-4" aria-hidden /> Sending now — {num(report?.totals.sent)} of {num(Number(c?.totalRecipients ?? 0))} so far. This page updates every 15 seconds.
          </p>
        )}

        <div role="tablist" aria-label="Report sections" className="mt-6 flex gap-1 overflow-x-auto border-b border-[var(--ky-border)]">
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={tab === t.key}
              onClick={() => setTab(t.key)}
              className={cn(
                "-mb-px inline-flex h-10 shrink-0 items-center gap-1.5 border-b-2 px-3 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]",
                tab === t.key ? "border-[var(--ky-brand-solid)] text-[var(--ky-text)]" : "border-transparent text-[var(--ky-text-secondary)] hover:text-[var(--ky-text)]",
              )}
            >
              <t.icon className="size-4" aria-hidden /> {t.label}
              {t.key === "bounces" && report && report.totals.bounced > 0 && <Pill tone="danger">{num(report.totals.bounced)}</Pill>}
            </button>
          ))}
        </div>

        <div className="mt-6">
          {!report ? (
            state === "loading" ? (
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
                {Array.from({ length: 6 }, (_, i) => (
                  <Skeleton key={i} className="h-28" />
                ))}
              </div>
            ) : null
          ) : tab === "overview" ? (
            <Overview report={report} onShow={(f) => setTab("recipients", { filter: f })} />
          ) : tab === "recipients" ? (
            <Recipients accountId={accountId} campaignId={campaignId} onExport={exportCsv} />
          ) : tab === "bounces" ? (
            <Bounces report={report} onShow={(f) => setTab("recipients", { filter: f })} />
          ) : (
            <EmailTab report={report} />
          )}
        </div>
      </EmailPage>
    </FeatureGate>
  );
}

/* ───────────────────────── Overview ───────────────────────── */

function Overview({ report, onShow }: { report: TCampaignReport; onShow: (filter: string) => void }) {
  const t = report.totals;
  const r = report.rates;
  const audience = Number(report.campaign.totalRecipients ?? t.sent);
  const kpis = [
    { label: "Recipients", value: num(audience), icon: Users, tone: "text-[var(--ky-text-secondary)]", caption: `${num(t.sent)} sent` },
    { label: "Delivered", value: pct(r.deliveredRate), icon: MailCheck, tone: "text-emerald-500", caption: `${num(t.delivered)} people` },
    { label: "Opened", value: pct(r.openRate), icon: MailOpen, tone: "text-violet-500", caption: `${num(t.opened)} people` },
    { label: "Clicked", value: pct(r.clickRate), icon: MousePointerClick, tone: "text-sky-500", caption: `${num(t.clicked)} people` },
    { label: "Bounced", value: pct(r.bounceRate), icon: MailX, tone: "text-rose-500", caption: `${num(t.bounced)} addresses` },
    { label: "Unsubscribed", value: pct(r.unsubscribeRate), icon: UserMinus, tone: "text-amber-500", caption: `${num(t.unsubscribed)} people` },
  ];
  const funnel = [
    { label: "Sent", value: t.sent, filter: "" },
    { label: "Delivered", value: t.delivered, filter: "delivered" },
    { label: "Opened", value: t.opened, filter: "opened" },
    { label: "Clicked", value: t.clicked, filter: "clicked" },
  ];
  const points = report.timeline.points.map((p) => ({
    ...p,
    label: new Date(p.at).toLocaleString("en-IN", report.timeline.unit === "hour" ? { hour: "numeric", day: "numeric", month: "short" } : { day: "numeric", month: "short" }),
  }));
  return (
    <div className="space-y-6">
      <section aria-label="Key numbers" className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {kpis.map((k) => (
          <KpiCard key={k.label} {...k} change={null} compareLabel="" />
        ))}
      </section>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <Card title="Opens and clicks over time" icon={BarChart3}>
          {points.length < 2 ? (
            <p className={cn("grid h-64 place-items-center text-sm", MUTED)}>The chart fills in as people open the email.</p>
          ) : (
            <div className="h-64" role="img" aria-label={`Opens and clicks by ${report.timeline.unit}`}>
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={points} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                  <defs>
                    <linearGradient id="cr-opens" x1="0" x2="0" y1="0" y2="1">
                      <stop offset="0%" stopColor="#8b5cf6" stopOpacity={0.25} />
                      <stop offset="100%" stopColor="#8b5cf6" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid vertical={false} stroke="var(--ky-border)" />
                  <XAxis dataKey="label" tick={{ fill: "var(--ky-text-secondary)", fontSize: 11 }} tickLine={false} axisLine={false} minTickGap={24} />
                  <YAxis allowDecimals={false} tick={{ fill: "var(--ky-text-secondary)", fontSize: 11 }} tickLine={false} axisLine={false} />
                  <Tooltip contentStyle={{ background: "var(--ky-bg-surface)", border: "1px solid var(--ky-border)", borderRadius: 8, color: "var(--ky-text)", fontSize: 12 }} />
                  <Area type="monotone" dataKey="opens" name="Opens" stroke="#8b5cf6" strokeWidth={2} fill="url(#cr-opens)" />
                  <Area type="monotone" dataKey="clicks" name="Clicks" stroke="#0ea5e9" strokeWidth={2} fill="none" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
          <p className={cn("mt-2 flex gap-4 text-xs", MUTED)}>
            <span className="flex items-center gap-1.5">
              <span className="size-2 rounded-full bg-[#8b5cf6]" aria-hidden /> Opens
            </span>
            <span className="flex items-center gap-1.5">
              <span className="size-2 rounded-full bg-[#0ea5e9]" aria-hidden /> Clicks
            </span>
          </p>
        </Card>

        <Card title="Funnel" icon={Users}>
          <ul className="space-y-4">
            {funnel.map((f) => (
              <li key={f.label}>
                <button type="button" onClick={() => onShow(f.filter)} className="block w-full rounded-lg text-left outline-none focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]">
                  <MeterRow label={f.label} value={num(f.value)} percent={t.sent ? (100 * f.value) / t.sent : 0} hint={t.sent ? pct((100 * f.value) / t.sent) : undefined} />
                </button>
              </li>
            ))}
          </ul>
          <p className={cn("mt-4 text-xs", MUTED)}>Opens are counted when pictures load, so some inboxes (Apple Mail privacy) count more opens and some count fewer.</p>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2 xl:grid-cols-3">
        <Card title="Links clicked" icon={Link2} className="xl:col-span-1">
          {!report.links.length ? (
            <p className={cn("text-sm", MUTED)}>No clicks yet.</p>
          ) : (
            <ul className="space-y-3">
              {report.links.slice(0, 8).map((l) => (
                <li key={l.url} className="flex items-center gap-3 text-sm">
                  <a href={l.url} target="_blank" rel="noopener noreferrer" className="min-w-0 flex-1 truncate text-[var(--ky-primary-text)] hover:underline" title={l.url}>
                    {l.url.replace(/^https?:\/\//, "")}
                  </a>
                  <span className="shrink-0 tabular-nums text-[var(--ky-text)]">{num(l.clicks)}</span>
                  <span className={cn("w-20 shrink-0 text-right text-xs tabular-nums", MUTED)}>{num(l.people)} people</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Breakdown title="Devices" icon={Monitor} rows={report.devices} iconFor={(l) => (/phone|mobile/i.test(l) ? Smartphone : /tablet/i.test(l) ? Tablet : Monitor)} />
        <Breakdown title="Inbox apps" icon={MailOpen} rows={report.clients} />
      </div>
    </div>
  );
}

function Breakdown({ title, icon, rows, iconFor }: { title: string; icon: typeof Monitor; rows: { label: string; count: number; percent: number }[]; iconFor?: (label: string) => typeof Monitor }) {
  return (
    <Card title={title} icon={icon}>
      {!rows.length ? (
        <p className={cn("text-sm", MUTED)}>Shows up once people open the email.</p>
      ) : (
        <ul className="space-y-3">
          {rows.slice(0, 6).map((r) => {
            const Icon = iconFor?.(r.label);
            return (
              <li key={r.label}>
                <MeterRow
                  label={
                    <span className="flex items-center gap-2">
                      {Icon && <Icon className="size-3.5 text-[var(--ky-text-secondary)]" aria-hidden />}
                      {r.label}
                    </span>
                  }
                  value={num(r.count)}
                  percent={r.percent}
                  hint={pct(r.percent)}
                />
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

/* ───────────────────────── Bounces ───────────────────────── */

function Bounces({ report, onShow }: { report: TCampaignReport; onShow: (filter: string) => void }) {
  const b = report.bounces;
  if (!report.totals.bounced)
    return <EmptyState icon={MailCheck} title="No bounces" text="Every email that went out was accepted by the receiving server. Nice and clean." />;
  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-2">
        <button type="button" onClick={() => onShow("hard_bounce")} className={cn(CARD, "p-5 text-left outline-none hover:border-[var(--ky-border-strong)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]")}>
          <p className="flex items-center gap-2 text-sm font-medium text-[var(--ky-text)]">
            <MailX className="size-4 text-[var(--ky-danger)]" aria-hidden /> Hard bounces
          </p>
          <p className="mt-2 text-2xl font-semibold tabular-nums text-[var(--ky-text)]">{num(b.hard)}</p>
          <p className={cn("mt-1 text-sm", MUTED)}>The address doesn't work: mailbox missing, account suspended by its company, or the domain is gone. Kyra stops emailing these automatically.</p>
        </button>
        <button type="button" onClick={() => onShow("soft_bounce")} className={cn(CARD, "p-5 text-left outline-none hover:border-[var(--ky-border-strong)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]")}>
          <p className="flex items-center gap-2 text-sm font-medium text-[var(--ky-text)]">
            <CircleAlert className="size-4 text-[var(--ky-warning)]" aria-hidden /> Soft bounces
          </p>
          <p className="mt-2 text-2xl font-semibold tabular-nums text-[var(--ky-text)]">{num(b.soft)}</p>
          <p className={cn("mt-1 text-sm", MUTED)}>A temporary problem: mailbox full, message too big, server busy. After 3 soft bounces in a row the address is paused too.</p>
        </button>
      </div>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <Card title="Why emails bounced" icon={ShieldAlert}>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[480px] text-sm">
              <thead>
                <tr className={cn("border-b border-[var(--ky-border)] text-left text-xs", MUTED)}>
                  <KyraTh icon={Info} className="py-2 pr-3 font-medium">Reason</KyraTh>
                  <KyraTh icon={Tag} className="px-3 py-2 font-medium">Type</KyraTh>
                  <KyraTh icon={Server} className="px-3 py-2 font-medium">Server code</KyraTh>
                  <KyraTh icon={AtSign} className="py-2 pl-3 text-right font-medium">Addresses</KyraTh>
                </tr>
              </thead>
              <tbody>
                {b.reasons.map((r) => (
                  <tr key={`${r.label}-${r.smtp}-${r.kind}`} className="border-b border-[var(--ky-border)] last:border-0">
                    <td className="py-2.5 pr-3 text-[var(--ky-text)]">{r.label}</td>
                    <td className="px-3 py-2.5">
                      <Pill tone={r.kind === "hard" ? "danger" : "warning"}>{r.kind === "hard" ? "Hard" : "Soft"}</Pill>
                    </td>
                    <td className={cn("px-3 py-2.5 font-mono text-xs", MUTED)}>{r.smtp ?? "—"}</td>
                    <td className="py-2.5 pl-3 text-right tabular-nums">{num(r.count)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
        <Card title="Bounces by domain" icon={Users}>
          <ul className="space-y-3">
            {b.domains.slice(0, 8).map((d) => (
              <li key={d.domain}>
                <MeterRow label={d.domain} value={num(d.count)} percent={report.totals.bounced ? (100 * d.count) / report.totals.bounced : 0} tone="var(--ky-danger)" />
              </li>
            ))}
          </ul>
          <p className={cn("mt-4 text-xs", MUTED)}>Many bounces from one company domain usually mean its accounts were closed or that company blocks outside email.</p>
        </Card>
      </div>
      <p className={cn("text-sm", MUTED)}>
        Tip: open the group these people came from and run <strong>Check addresses</strong> before the next send, then export only the working ones.
      </p>
    </div>
  );
}

/* ───────────────────────── Recipients ───────────────────────── */

function recipientState(r: TRecipientRow): { label: string; tone: "success" | "info" | "brand" | "danger" | "warning" | "neutral" } {
  if (r.bounceKind === "hard" || (r.status === "BOUNCED" && !r.bounceKind)) return { label: r.bounceLabel || "Bounced", tone: "danger" };
  if (r.bounceKind === "soft") return { label: r.bounceLabel || "Soft bounce", tone: "warning" };
  if (r.status === "UNSUBSCRIBED") return { label: "Unsubscribed", tone: "warning" };
  if (r.clickedAt) return { label: "Clicked", tone: "brand" };
  if (r.openedAt) return { label: "Opened", tone: "success" };
  if (r.status === "FAILED") return { label: "Not sent", tone: "danger" };
  if (r.status === "SKIPPED") return { label: "Skipped", tone: "neutral" };
  if (r.deliveredAt || r.status === "DELIVERED") return { label: "Delivered", tone: "info" };
  if (r.sentAt) return { label: "Sent", tone: "info" };
  return { label: "Waiting", tone: "neutral" };
}

function Recipients({ accountId, campaignId, onExport }: { accountId: string; campaignId: string; onExport: () => void }) {
  const [params, setParams] = useSearchParams();
  const filter = params.get("filter") ?? "";
  const [query, setQuery] = useState("");
  const search = useDebounce(query, 300);
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<{ docs: TRecipientRow[]; total: number; pages: number } | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [open, setOpen] = useState<TRecipientRow | null>(null);

  useEffect(() => setPage(1), [filter, search]);
  const load = useCallback(async () => {
    setState("loading");
    try {
      const res = await emailMarketingService.recipients(accountId, campaignId, { page, limit: 25, status: filter || undefined, search: search || undefined });
      const data = res.data as unknown as { docs: TRecipientRow[]; pagination?: { totalDocs?: number; totalPages?: number } };
      setRows({ docs: data.docs ?? [], total: data.pagination?.totalDocs ?? 0, pages: data.pagination?.totalPages ?? 1 });
      setState("ready");
    } catch {
      setState("error");
    }
  }, [accountId, campaignId, page, filter, search]);
  useEffect(() => {
    void load();
  }, [load]);

  const setFilter = (f: string) => {
    const p = new URLSearchParams(params);
    if (f) p.set("filter", f);
    else p.delete("filter");
    setParams(p, { replace: true });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div role="radiogroup" aria-label="Show" className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              role="radio"
              aria-checked={filter === f.key || (["hard_bounce", "soft_bounce"].includes(filter) && f.key === "bounced")}
              onClick={() => setFilter(f.key)}
              className={cn(
                "h-8 shrink-0 rounded-full border px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]",
                filter === f.key || (["hard_bounce", "soft_bounce"].includes(filter) && f.key === "bounced")
                  ? "border-[var(--ky-brand-solid)] bg-[var(--ky-primary-subtle)] text-[var(--ky-primary-text)]"
                  : "border-[var(--ky-border)] text-[var(--ky-text-secondary)] hover:text-[var(--ky-text)]",
              )}
            >
              {f.label}
            </button>
          ))}
        </div>
        <div className="flex gap-2">
          <label className="relative block w-full lg:w-64">
            <span className="sr-only">Search recipients</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[var(--ky-text-secondary)]" aria-hidden />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search email or name" className={cn(INPUT, "pl-9")} />
          </label>
          <KyraButton variant="secondary" onClick={onExport} className="shrink-0" title="Download every recipient as CSV">
            <Download aria-hidden /> <span className="hidden sm:inline">CSV</span>
          </KyraButton>
        </div>
      </div>
      {filter.endsWith("_bounce") && (
        <p className={cn("text-sm", MUTED)}>
          Showing {filter === "hard_bounce" ? "hard" : "soft"} bounces only.{" "}
          <KyraButton variant="link" onClick={() => setFilter("bounced")}>
            Show all bounces
          </KyraButton>
        </p>
      )}
      {state === "error" && <ErrorBanner text="Couldn't load recipients." onRetry={load} />}

      <div className={cn(CARD, "overflow-hidden", state === "loading" && rows && "opacity-60")}>
        {!rows ? (
          <div className="space-y-2 p-4">
            {[0, 1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-12" />
            ))}
          </div>
        ) : !rows.docs.length ? (
          <div className="p-4">
            <EmptyState icon={Users} title="Nobody here" text={search || filter ? "Try another filter or search." : "Recipients appear once the campaign starts sending."} />
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className={cn("border-b border-[var(--ky-border)] text-left text-xs", MUTED)}>
                <KyraTh icon={User} className="px-4 py-3 font-medium sm:px-5">Recipient</KyraTh>
                <KyraTh icon={CircleDot} className="px-3 py-3 font-medium">Status</KyraTh>
                <KyraTh icon={MailOpen} className="hidden px-3 py-3 font-medium md:table-cell">Opened</KyraTh>
                <KyraTh icon={MousePointerClick} className="hidden px-3 py-3 font-medium lg:table-cell">Clicks</KyraTh>
                <KyraTh icon={MonitorSmartphone} className="hidden px-3 py-3 font-medium lg:table-cell">Device</KyraTh>
              </tr>
            </thead>
            <tbody>
              {rows.docs.map((r) => {
                const s = recipientState(r);
                return (
                  <tr key={r.id} className="cursor-pointer border-b border-[var(--ky-border)] last:border-0 hover:bg-[var(--ky-bg-surface-sunken)]" onClick={() => setOpen(r)}>
                    <td className="max-w-[16rem] px-4 py-3 sm:px-5">
                      <button type="button" onClick={() => setOpen(r)} className="block max-w-full truncate text-left font-medium text-[var(--ky-text)] outline-none hover:underline focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]">
                        {r.name || r.email}
                      </button>
                      {r.name && <p className={cn("truncate text-xs", MUTED)}>{r.email}</p>}
                    </td>
                    <td className="px-3 py-3">
                      <Pill tone={s.tone}>{s.label}</Pill>
                    </td>
                    <td className={cn("hidden whitespace-nowrap px-3 py-3 text-xs md:table-cell", MUTED)}>{r.openedAt ? when(r.openedAt) : "—"}</td>
                    <td className="hidden px-3 py-3 tabular-nums lg:table-cell">{r.clickCount ? num(r.clickCount) : "—"}</td>
                    <td className={cn("hidden px-3 py-3 text-xs lg:table-cell", MUTED)}>{[r.client, r.device].filter(Boolean).join(" · ") || "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
      {rows && rows.pages > 1 && (
        <nav aria-label="Pages" className="flex items-center justify-between gap-3 text-sm">
          <span className={MUTED}>
            Page {page} of {rows.pages} · {num(rows.total)} people
          </span>
          <span className="flex gap-2">
            <KyraButton size="sm" variant="secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}>
              Previous
            </KyraButton>
            <KyraButton size="sm" variant="secondary" disabled={page >= rows.pages} onClick={() => setPage(page + 1)}>
              Next
            </KyraButton>
          </span>
        </nav>
      )}
      <TimelineDrawer accountId={accountId} campaignId={campaignId} recipient={open} onClose={() => setOpen(null)} />
    </div>
  );
}

const EVENT: Record<string, { label: string; icon: typeof Send; tone: string }> = {
  QUEUED: { label: "Queued", icon: Send, tone: "text-[var(--ky-text-secondary)]" },
  SENT: { label: "Sent", icon: Send, tone: "text-sky-500" },
  DELIVERED: { label: "Delivered", icon: MailCheck, tone: "text-emerald-500" },
  OPENED: { label: "Opened", icon: MailOpen, tone: "text-violet-500" },
  CLICKED: { label: "Clicked a link", icon: MousePointerClick, tone: "text-sky-500" },
  BOUNCED: { label: "Bounced", icon: MailX, tone: "text-rose-500" },
  COMPLAINED: { label: "Marked as spam", icon: ShieldAlert, tone: "text-rose-500" },
  UNSUBSCRIBED: { label: "Unsubscribed", icon: UserMinus, tone: "text-amber-500" },
  FAILED: { label: "Couldn't send", icon: CircleAlert, tone: "text-rose-500" },
};

function TimelineDrawer({ accountId, campaignId, recipient, onClose }: { accountId: string; campaignId: string; recipient: TRecipientRow | null; onClose: () => void }) {
  const [data, setData] = useState<TRecipientTimeline | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    if (!recipient) return;
    setData(null);
    setError(false);
    emailPlusApi
      .recipientTimeline(accountId, campaignId, recipient.id)
      .then((r) => setData(r.data.doc))
      .catch(() => setError(true));
  }, [accountId, campaignId, recipient]);
  const s = recipient ? recipientState(recipient) : null;
  const events = useMemo(() => [...(data?.events ?? [])].sort((a, b) => +new Date(a.at) - +new Date(b.at)), [data]);
  return (
    <Sheet open={!!recipient} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="w-full border-[var(--ky-border)] bg-[var(--ky-bg-surface)] text-[var(--ky-text)] sm:max-w-md">
        <SheetHeader>
          <SheetTitle className="truncate">{recipient?.name || recipient?.email}</SheetTitle>
          <SheetDescription className="truncate">{recipient?.email}</SheetDescription>
        </SheetHeader>
        <div className="space-y-5 overflow-y-auto px-4 pb-6">
          {s && <Pill tone={s.tone}>{s.label}</Pill>}
          {error ? (
            <ErrorBanner text="Couldn't load the timeline." />
          ) : !data ? (
            <div className="space-y-3">
              <Skeleton className="h-10" />
              <Skeleton className="h-10" />
              <Skeleton className="h-10" />
            </div>
          ) : !events.length ? (
            <p className={cn("text-sm", MUTED)}>Nothing has happened yet.</p>
          ) : (
            <ol className="relative space-y-5 border-l border-[var(--ky-border)] pl-6">
              {events.map((e, i) => {
                const meta = EVENT[e.type] ?? { label: e.type, icon: Send, tone: "text-[var(--ky-text-secondary)]" };
                return (
                  <li key={`${e.type}-${e.at}-${i}`} className="relative">
                    <span className="absolute -left-[37px] grid size-6 place-items-center rounded-full border border-[var(--ky-border)] bg-[var(--ky-bg-surface)]">
                      <meta.icon className={cn("size-3.5", meta.tone)} aria-hidden />
                    </span>
                    <p className="text-sm font-medium text-[var(--ky-text)]">{meta.label}</p>
                    <p className={cn("text-xs", MUTED)}>{when(e.at)}</p>
                    {e.detail && <p className={cn("mt-1 break-all text-xs", MUTED)}>{e.detail}</p>}
                  </li>
                );
              })}
            </ol>
          )}
          {recipient && (recipient.client || recipient.device) && (
            <p className={cn("text-xs", MUTED)}>
              Opened with {[recipient.client, recipient.device].filter(Boolean).join(" on ")}
            </p>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}

/* ───────────────────────── Email ───────────────────────── */

function EmailTab({ report }: { report: TCampaignReport }) {
  const c = report.campaign;
  return (
    <div className={cn(CARD, "overflow-hidden")}>
      <div className="border-b border-[var(--ky-border)] p-4 text-sm sm:px-5">
        <p className="font-semibold text-[var(--ky-text)]">{c.subject}</p>
        <p className={cn("text-xs", MUTED)}>
          {c.fromName} {c.fromEmail && <>&lt;{c.fromEmail}&gt;</>}
        </p>
      </div>
      <div className="bg-[var(--ky-bg-surface-sunken)] p-4">
        <div className="mx-auto max-w-[720px] overflow-hidden rounded-xl border border-[var(--ky-border)]">
          <EmailPreviewFrame html={String(c.html ?? "")} className="h-[70vh]" />
        </div>
      </div>
    </div>
  );
}
