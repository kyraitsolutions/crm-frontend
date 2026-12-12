import { createPdfReport } from "@/lib/pdf-report";
import { formatPhone } from "@/utils/phone.utils";

import type { TCampaignAnalytics, TRecipient, TWhatsAppInsights } from "../types";

// "Download PDF" for the WhatsApp marketing overview and for one campaign's report.

const n = (v: number | null | undefined) => (v == null ? "—" : Number(v).toLocaleString("en-IN"));
const p = (v: number | null | undefined) => (v == null ? "—" : `${Number(Number(v).toFixed(1))}%`);
const d = (iso?: string | null) => (iso ? new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "—");
const money = (v: number, currency: string) => `${currency === "INR" ? "Rs " : `${currency} `}${v.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
const stamp = () => `Generated ${new Date().toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}`;
const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
export const hourLabel = (h: number) => `${h % 12 === 0 ? 12 : h % 12} ${h < 12 ? "am" : "pm"}`;
export const durationLabel = (minutes: number | null | undefined) => {
  if (minutes == null) return "—";
  if (minutes < 1) return "under a minute";
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  if (h < 48) return `${h} h ${minutes % 60 ? `${minutes % 60} min` : ""}`.trim();
  return `${Math.round(h / 24)} days`;
};
const change = (v: number | null, unit: "%" | "pts") => (v == null ? "No earlier data" : `${v > 0 ? "+" : ""}${v}${unit === "%" ? "%" : " pts"} vs previous`);
const statusText = (s: string) => s.charAt(0) + s.slice(1).toLowerCase();

export async function downloadOverviewReport(data: TWhatsAppInsights, workspace: string) {
  const period = `${d(data.range.from)} – ${d(data.range.to)}`;
  const r = await createPdfReport({ title: "WhatsApp marketing report", subtitle: workspace || "Kyra workspace", meta: stamp(), footer: "Kyra CRM · WhatsApp marketing report" });
  r.note(`Period: last ${data.range.days} days (${period}) · times in ${data.range.timeZone}`);
  r.kpis([
    { label: "Messages sent", value: n(data.kpis.sent.value), note: change(data.kpis.sent.change, "%") },
    { label: "Delivered", value: p(data.kpis.deliveredRate.value), note: change(data.kpis.deliveredRate.change, "pts") },
    { label: "Read", value: p(data.kpis.readRate.value), note: change(data.kpis.readRate.change, "pts") },
    { label: "Replied", value: p(data.kpis.replyRate.value), note: change(data.kpis.replyRate.change, "pts") },
    { label: "Failed", value: p(data.kpis.failRate.value), note: `${n(data.totals.failed)} messages` },
    { label: "Opted out", value: p(data.kpis.optOutRate.value), note: `${n(data.totals.optedOut)} people` },
    { label: "Campaigns", value: n(data.totals.campaigns), note: "Sent in this period" },
    { label: "Est. cost", value: money(data.cost.total, data.cost.currency), note: `${n(data.cost.delivered)} delivered x ${data.cost.rate}` },
  ]);
  const f = data.funnel;
  r.bars("Funnel", [
    { label: "Sent", value: f.sent },
    { label: "Delivered", value: f.delivered, display: `${n(f.delivered)}  (${p(data.rates.deliveredRate)})` },
    { label: "Read", value: f.read, display: `${n(f.read)}  (${p(data.rates.readRate)})` },
    { label: "Replied", value: f.replied, display: `${n(f.replied)}  (${p(data.rates.replyRate)})` },
  ]);
  r.columns("Messages sent per day", data.daily.map((x) => x.sent + x.failed), { first: d(data.daily[0]?.day), last: d(data.daily[data.daily.length - 1]?.day), right: period });
  r.columns("When people read your messages", data.engagement.readsByHour, {
    first: "12 am",
    last: "11 pm",
    right: data.engagement.bestHour == null ? undefined : `Most reads around ${hourLabel(data.engagement.bestHour)}`,
    empty: "No reads in this period.",
    height: 28,
  });
  r.kpis([
    { label: "Average time to read", value: durationLabel(data.timing.avgReadMinutes) },
    { label: "Read within an hour", value: p(data.timing.readWithinHourRate) },
    { label: "Average time to reply", value: durationLabel(data.timing.avgReplyMinutes) },
    { label: "Best day", value: data.engagement.bestWeekday ? WEEKDAYS[data.engagement.bestWeekday - 1] : "—" },
  ]);
  r.bars(
    "Why messages failed",
    data.failureReasons.map((x) => ({ label: x.label, value: x.count, note: `${x.retryable ? "Can retry" : "Won't retry"} · ${x.hint}` })),
    { empty: "No failed messages in this period." },
  );
  r.table(
    "Campaigns",
    [
      { label: "Campaign", width: 62 },
      { label: "Sent", width: 22, align: "right" },
      { label: "Delivered", width: 24, align: "right" },
      { label: "Read", width: 22, align: "right" },
      { label: "Replied", width: 24, align: "right" },
      { label: "Failed", width: 24, align: "right" },
    ],
    data.topCampaigns.map((c) => [c.name, n(c.sent), p(c.deliveredRate), p(c.readRate), p(c.replyRate), n(c.failed)]),
    { empty: "No campaigns sent in this period." },
  );
  r.table(
    "Templates",
    [
      { label: "Template", width: 70 },
      { label: "Campaigns", width: 24, align: "right" },
      { label: "Sent", width: 28, align: "right" },
      { label: "Read", width: 28, align: "right" },
      { label: "Replied", width: 28, align: "right" },
    ],
    data.templates.map((t) => [t.name.replace(/_/g, " "), n(t.campaigns), n(t.sent), p(t.readRate), p(t.replyRate)]),
    { empty: "No templates used in this period." },
  );
  r.note("Rates: delivered of sent; read and replied of delivered. Cost is an estimate: Meta bills each delivered marketing message, and prices vary by country.");
  r.save(`whatsapp-marketing-${data.range.key}-${data.generatedAt.slice(0, 10)}.pdf`);
}

export async function downloadCampaignReport(data: TCampaignAnalytics, recipients: TRecipient[], workspace: string) {
  const c = data.campaign;
  const f = data.funnel;
  const rate = (a: number, b: number) => (b ? (a / b) * 100 : 0);
  const delivered = f.delivered || f.sent;
  const r = await createPdfReport({ title: c.name, subtitle: `${workspace || "Kyra workspace"} · WhatsApp campaign`, meta: stamp(), footer: `Kyra CRM · ${c.name}` });
  r.note(
    [`Status: ${statusText(c.status)}`, `Template: ${(c.templateName || "—").replace(/_/g, " ")}`, c.startedAt ? `Started ${d(c.startedAt)}` : "", c.completedAt ? `Finished ${d(c.completedAt)}` : "", c.scheduledAt && c.status === "SCHEDULED" ? `Scheduled for ${d(c.scheduledAt)}` : ""]
      .filter(Boolean)
      .join("   ·   "),
  );
  r.kpis([
    { label: "Recipients", value: n(c.totalRecipients ?? c.eligibleCount), note: c.excludedCount ? `${n(c.excludedCount)} left out` : undefined },
    { label: "Delivered", value: p(rate(f.delivered, c.sentCount || 0)), note: `${n(f.delivered)} messages` },
    { label: "Read", value: p(rate(f.read, delivered)), note: `${n(f.read)} people` },
    { label: "Replied", value: p(rate(f.replied, delivered)), note: `${n(f.replied)} people` },
    { label: "Failed", value: n(c.failedCount), note: `${n(data.segments.failed)} can be retried` },
    { label: "Opted out", value: n(c.optedOutCount), note: "After this campaign" },
    { label: "Not read yet", value: n(data.segments.unread), note: "Can be retargeted" },
    { label: "Est. cost", value: money(data.cost.total, data.cost.currency), note: `Rate ${data.cost.rate} per message` },
  ]);
  r.bars("Funnel", [
    { label: "Sent", value: f.sent },
    { label: "Delivered", value: f.delivered },
    { label: "Read", value: f.read },
    { label: "Replied", value: f.replied },
  ]);
  r.bars(
    "Why messages failed",
    data.failureReasons.map((x) => ({ label: x.label, value: x.count, note: `${x.retryable ? "Can retry" : "Won't retry"} · ${x.hint}` })),
    { empty: "No failed messages." },
  );
  const failed = recipients.filter((x) => x.status === "FAILED");
  r.table(
    failed.length ? "Recipients (failed first)" : "Recipients",
    [
      { label: "Name", width: 48 },
      { label: "Number", width: 40 },
      { label: "Status", width: 24 },
      { label: "Reason / last update", width: 66 },
    ],
    [...failed, ...recipients.filter((x) => x.status !== "FAILED")].map((x) => [
      x.name || "—",
      formatPhone(`+${String(x.phone).replace(/^\+/, "")}`),
      statusText(x.repliedAt ? "REPLIED" : x.status),
      x.status === "FAILED" ? x.reason?.label || x.error || "Failed" : d(x.repliedAt || x.readAt || x.deliveredAt || x.sentAt),
    ]),
    { empty: "No recipients yet.", right: recipients.length ? `${n(recipients.length)} shown` : undefined },
  );
  r.save(`whatsapp-campaign-${c.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || c.id}.pdf`);
}
