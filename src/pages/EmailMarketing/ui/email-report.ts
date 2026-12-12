import { createPdfReport } from "@/lib/pdf-report";

import { templateCategoryLabel } from "../components/CreateTemplateDialog";
import type { TCampaignReport, TEmailOverview } from "../services/email-plus.api";
import type { EmailTemplate } from "../types";

// "Download PDF" reports for email marketing.

const n = (v: number | null | undefined) => (v == null ? "—" : Number(v).toLocaleString("en-IN"));
// Tiny non-zero rates (spam complaints) keep two decimals so 0.04% doesn't read as 0%.
const p = (v: number | null | undefined) => (v == null ? "—" : `${Number(Number(v).toFixed(v > 0 && v < 0.1 ? 2 : 1))}%`);
const d = (iso?: string | null) => (iso ? new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "—");
const stamp = () => `Generated ${new Date().toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}`;

/** Totals over every template: sent, opens and clicks, with rates of delivered (or sent) mail. */
export function templateTotals(templates: EmailTemplate[]) {
  const sum = (k: "campaigns" | "sent" | "delivered" | "opened" | "clicked" | "bounced" | "unsubscribed") =>
    templates.reduce((acc, t) => acc + (t.stats?.[k] ?? 0), 0);
  const sent = sum("sent");
  const delivered = sum("delivered");
  const base = delivered || sent;
  const rate = (v: number) => (base ? Math.round((v / base) * 1000) / 10 : null);
  const opened = sum("opened");
  const clicked = sum("clicked");
  return {
    templates: templates.length,
    used: templates.filter((t) => (t.stats?.campaigns ?? 0) > 0 || (t.automations?.length ?? 0) > 0).length,
    campaigns: sum("campaigns"),
    sent,
    delivered,
    opened,
    clicked,
    bounced: sum("bounced"),
    unsubscribed: sum("unsubscribed"),
    openRate: rate(opened),
    clickRate: rate(clicked),
  };
}

/** Best open rate among templates with enough mail to compare (20+ sent). */
export const bestTemplate = (templates: EmailTemplate[]) =>
  templates
    .filter((t) => (t.stats?.sent ?? 0) >= 20 && t.stats?.openRate != null)
    .sort((a, b) => (b.stats!.openRate ?? 0) - (a.stats!.openRate ?? 0))[0] ?? null;

export async function downloadTemplatesReport(templates: EmailTemplate[], workspace: string) {
  const t = templateTotals(templates);
  const best = bestTemplate(templates);
  const r = await createPdfReport({ title: "Email templates report", subtitle: workspace || "Kyra workspace", meta: stamp(), footer: "Kyra CRM · Email templates report" });
  r.kpis([
    { label: "Templates", value: n(t.templates), note: `${n(t.used)} in use` },
    { label: "Campaigns", value: n(t.campaigns), note: "Made from a template" },
    { label: "Emails sent", value: n(t.sent), note: `${n(t.delivered)} delivered` },
    { label: "Open rate", value: p(t.openRate), note: `${n(t.opened)} opens` },
    { label: "Click rate", value: p(t.clickRate), note: `${n(t.clicked)} clicks` },
    { label: "Best opens", value: best ? p(best.stats?.openRate) : "—", note: best ? best.name : "Needs 20+ sent" },
  ]);
  const ranked = [...templates].sort((a, b) => (b.stats?.sent ?? 0) - (a.stats?.sent ?? 0));
  r.bars(
    "Open rate by template",
    ranked
      .filter((x) => x.stats?.openRate != null)
      .slice(0, 12)
      .map((x) => ({ label: x.name, value: x.stats?.openRate ?? 0, display: p(x.stats?.openRate), note: `${n(x.stats?.sent)} sent` })),
    { empty: "No template has been sent yet." },
  );
  r.table(
    "Templates",
    [
      { label: "Template", width: 54 },
      { label: "Category", width: 24 },
      { label: "Campaigns", width: 20, align: "right" },
      { label: "Sent", width: 20, align: "right" },
      { label: "Opens", width: 18, align: "right" },
      { label: "Clicks", width: 18, align: "right" },
      { label: "Last used", width: 24, align: "right" },
    ],
    ranked.map((x) => [x.name, templateCategoryLabel(x.category), n(x.stats?.campaigns), n(x.stats?.sent), p(x.stats?.openRate), p(x.stats?.clickRate), d(x.lastUsedAt)]),
    { empty: "No templates yet." },
  );
  const automations = templates.flatMap((x) => (x.automations ?? []).map((a) => [x.name, a.name, a.status.charAt(0).toUpperCase() + a.status.slice(1)]));
  if (automations.length) {
    r.table(
      "Used in automations",
      [
        { label: "Template", width: 70 },
        { label: "Automation", width: 78 },
        { label: "Status", width: 30, align: "right" },
      ],
      automations,
    );
  }
  r.note("Rates: opens and clicks of delivered mail (of sent mail when delivery isn't tracked). Opens are approximate: some mail apps load images automatically, others block them.");
  r.save(`email-templates-${new Date().toISOString().slice(0, 10)}.pdf`);
}

const change = (v: number | null, unit: "%" | "pts") => (v == null ? "No earlier data" : `${v > 0 ? "+" : ""}${v}${unit === "%" ? "%" : " pts"} vs previous`);
const titleCase = (v: string) => v.charAt(0) + v.slice(1).toLowerCase();

export async function downloadEmailOverviewReport(data: TEmailOverview, workspace: string) {
  const r = await createPdfReport({ title: "Email marketing report", subtitle: workspace || "Kyra workspace", meta: stamp(), footer: "Kyra CRM · Email marketing report" });
  r.note(`Period: ${d(data.from)} – ${d(data.to)} (last ${data.range.replace("d", "")} days)`);
  const k = data.kpis;
  r.kpis([
    { label: "Emails sent", value: n(k.sent.value), note: change(k.sent.change, "%") },
    { label: "Delivered", value: p(k.deliveredRate.value), note: change(k.deliveredRate.change, "pts") },
    { label: "Opened", value: p(k.openRate.value), note: change(k.openRate.change, "pts") },
    { label: "Clicked", value: p(k.clickRate.value), note: change(k.clickRate.change, "pts") },
    { label: "Bounced", value: p(k.bounceRate.value), note: `${n(data.totals.bounced)} emails` },
    { label: "Unsubscribed", value: p(k.unsubscribeRate.value), note: `${n(data.totals.unsubscribed)} people` },
    { label: "Spam complaints", value: p(k.complaintRate.value), note: `${n(data.totals.complained)} complaints` },
    { label: "Deliverability", value: data.deliverability.score == null ? "—" : `${data.deliverability.score}/100`, note: data.deliverability.previous == null ? "Score out of 100" : `Was ${data.deliverability.previous}` },
  ]);
  const top = Math.max(1, ...data.funnel.map((f) => f.value));
  r.bars(
    "Funnel",
    data.funnel.map((f) => ({ label: f.label, value: (f.value / top) * 100, display: n(f.value) })),
    { empty: "Nothing sent in this period." },
  );
  r.columns(
    "Emails sent per day",
    data.series.map((x) => x.sent),
    { first: d(data.series[0]?.day), last: d(data.series.at(-1)?.day), empty: "Nothing sent in this period." },
  );
  r.table(
    "Daily results",
    [
      { label: "Day", width: 58 },
      { label: "Sent", width: 40, align: "right" },
      { label: "Opened", width: 40, align: "right" },
      { label: "Clicked", width: 40, align: "right" },
    ],
    data.series.filter((x) => x.sent || x.opened || x.clicked).map((x) => [d(x.day), n(x.sent), n(x.opened), n(x.clicked)]),
    { empty: "Nothing sent in this period." },
  );
  r.table(
    "Campaigns",
    [
      { label: "Campaign", width: 58 },
      { label: "Status", width: 24 },
      { label: "Sent", width: 22, align: "right" },
      { label: "Opens", width: 22, align: "right" },
      { label: "Clicks", width: 22, align: "right" },
      { label: "Sent on", width: 30, align: "right" },
    ],
    data.top.map((c) => [c.name, titleCase(c.status), n(c.sent), p(c.openRate), p(c.clickRate), d(c.sentAt)]),
    { empty: "No campaigns sent in this period." },
  );
  r.note(`Campaigns: ${n(data.counts.campaigns)} in total, ${n(data.counts.scheduled)} scheduled, ${n(data.counts.drafts)} drafts. Rates: delivered of sent; opens, clicks, bounces, unsubscribes and complaints of delivered. Opens are approximate (some mail apps load images automatically, others block them).`);
  r.save(`email-marketing-${data.range}-${new Date().toISOString().slice(0, 10)}.pdf`);
}

export async function downloadEmailCampaignReport(report: TCampaignReport, workspace: string) {
  const c = report.campaign;
  const t = report.totals;
  const rt = report.rates;
  const r = await createPdfReport({ title: c.name || "Email campaign", subtitle: workspace || "Kyra workspace", meta: stamp(), footer: `Kyra CRM · Campaign report · ${c.name}` });
  r.note(
    [
      `Subject: ${c.subject}`,
      c.fromEmail ? `From: ${c.fromName ? `${c.fromName} <${c.fromEmail}>` : c.fromEmail}` : "",
      `Status: ${titleCase(String(c.status))}`,
      c.startedAt ? `Sent: ${d(c.startedAt)}` : c.scheduledAt ? `Scheduled: ${d(c.scheduledAt)}` : "",
      `Audience: ${n(Number(c.totalRecipients ?? 0))}`,
    ]
      .filter(Boolean)
      .join(" · "),
  );
  r.kpis([
    { label: "Sent", value: n(t.sent), note: `of ${n(Number(c.totalRecipients ?? 0))} people` },
    { label: "Delivered", value: p(rt.deliveredRate), note: `${n(t.delivered)} emails` },
    { label: "Opened", value: p(rt.openRate), note: `${n(t.opened)} people` },
    { label: "Clicked", value: p(rt.clickRate), note: `${n(t.clicked)} people` },
    { label: "Bounced", value: p(rt.bounceRate), note: `${n(report.bounces.hard)} hard · ${n(report.bounces.soft)} soft` },
    { label: "Unsubscribed", value: p(rt.unsubscribeRate), note: `${n(t.unsubscribed)} people` },
    { label: "Complaints", value: p(rt.complaintRate), note: `${n(t.complained)} marked spam` },
  ]);
  const top = Math.max(1, t.sent);
  r.bars("Funnel", [
    { label: "Sent", value: 100, display: n(t.sent) },
    { label: "Delivered", value: (t.delivered / top) * 100, display: n(t.delivered), note: p(rt.deliveredRate) },
    { label: "Opened", value: (t.opened / top) * 100, display: n(t.opened), note: p(rt.openRate) },
    { label: "Clicked", value: (t.clicked / top) * 100, display: n(t.clicked), note: p(rt.clickRate) },
  ]);
  const pts = report.timeline.points;
  r.columns(`Opens per ${report.timeline.unit}`, pts.map((x) => x.opens), { first: d(pts[0]?.at), last: d(pts.at(-1)?.at), empty: "No opens yet." });
  r.table(
    "Links clicked",
    [
      { label: "Link", width: 118 },
      { label: "Clicks", width: 30, align: "right" },
      { label: "People", width: 30, align: "right" },
    ],
    report.links.map((l) => [l.url, n(l.clicks), n(l.people)]),
    { empty: "No link clicks yet." },
  );
  r.bars("Devices", report.devices.map((x) => ({ label: x.label, value: x.percent, display: p(x.percent), note: n(x.count) })), { empty: "No opens yet." });
  r.bars("Mail apps", report.clients.map((x) => ({ label: x.label, value: x.percent, display: p(x.percent), note: n(x.count) })), { empty: "No opens yet." });
  r.table(
    "Bounce reasons",
    [
      { label: "Reason", width: 104 },
      { label: "Type", width: 24 },
      { label: "Code", width: 26 },
      { label: "Emails", width: 24, align: "right" },
    ],
    report.bounces.reasons.map((b) => [b.label, b.kind === "hard" ? "Hard" : "Soft", b.smtp ?? "—", n(b.count)]),
    { empty: "No bounces." },
  );
  if (report.bounces.domains.length) {
    r.table(
      "Bounces by domain",
      [
        { label: "Domain", width: 148 },
        { label: "Emails", width: 30, align: "right" },
      ],
      report.bounces.domains.map((x) => [x.domain, n(x.count)]),
    );
  }
  r.note("Rates: delivered of sent; opens, clicks, bounces, unsubscribes and complaints of delivered. Hard bounces are never mailed again; soft bounces are retried. Use Export for every recipient.");
  r.save(`email-campaign-${(c.name || "report").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}-${new Date().toISOString().slice(0, 10)}.pdf`);
}
