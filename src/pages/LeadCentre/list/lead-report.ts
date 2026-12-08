import type { TLeadReport } from "../services/lead.service";
import { formatDay, sourceMeta, statusLabel } from "./lead-list.model";

// "Download report": a one-to-two page PDF of the current filters: totals, leads per day and
// breakdowns by stage, status, source and owner. jsPDF is loaded only when someone asks.

type TRgb = [number, number, number];
const INK: TRgb = [17, 24, 39];
const MUTED: TRgb = [107, 114, 128];
const LINE: TRgb = [229, 231, 235];
const SOFT: TRgb = [249, 250, 251];

const hexToRgb = (hex: string): TRgb => {
  const clean = hex.replace("#", "");
  const full = clean.length === 3 ? clean.split("").map((c) => c + c).join("") : clean;
  const value = Number.parseInt(full.slice(0, 6), 16);
  return Number.isNaN(value) ? [219, 39, 119] : [(value >> 16) & 255, (value >> 8) & 255, value & 255];
};

/** The workspace's brand colour as RGB (the CSS token may be oklch, so let the browser convert it). */
const brandRgb = (): TRgb => {
  try {
    const probe = document.createElement("span");
    probe.style.color = "var(--ky-brand-600)";
    document.body.appendChild(probe);
    const canvas = document.createElement("canvas").getContext("2d");
    const computed = getComputedStyle(probe).color;
    probe.remove();
    if (canvas && computed) {
      canvas.fillStyle = computed;
      canvas.fillRect(0, 0, 1, 1);
      const [r, g, b] = canvas.getImageData(0, 0, 1, 1).data;
      if (r + g + b > 0) return [r, g, b];
    }
  } catch {
    /* jsdom or an old browser */
  }
  return hexToRgb("#db2777");
};

// Built-in PDF fonts only cover Latin text; anything else becomes "?" instead of garbage.
const safe = (text: string) => text.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^\x20-\x7E\u00A0-\u00FF\u2013\u2014\u00B7\u2022\u2026\u201C\u201D\u2018\u2019]/g, "?");

export type TReportInput = {
  report: TLeadReport;
  workspace: string;
  filters: string[];
  stageLabel: (key: string) => string;
};

export async function downloadLeadReport({ report, workspace, filters, stageLabel }: TReportInput) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const brand = brandRgb();
  const W = 210;
  const M = 16;
  const inner = W - M * 2;
  let y = 0;

  const text = (value: string, x: number, top: number, options: { size?: number; bold?: boolean; color?: TRgb; align?: "left" | "right" | "center"; maxWidth?: number } = {}) => {
    doc.setFont("helvetica", options.bold ? "bold" : "normal");
    doc.setFontSize(options.size ?? 10);
    doc.setTextColor(...(options.color ?? INK));
    doc.text(safe(value), x, top, { align: options.align ?? "left", maxWidth: options.maxWidth });
  };
  const ensure = (space: number) => {
    if (y + space > 297 - 18) {
      doc.addPage();
      y = 20;
    }
  };

  // Header band
  doc.setFillColor(...brand);
  doc.rect(0, 0, W, 34, "F");
  text("Leads report", M, 15, { size: 20, bold: true, color: [255, 255, 255] });
  text(workspace || "Kyra workspace", M, 23, { size: 11, color: [255, 255, 255] });
  const generated = new Date(report.generatedAt);
  text(
    `Generated ${formatDay(report.generatedAt)}, ${generated.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })} · ${report.timeZone}`,
    W - M,
    23,
    { size: 9, color: [255, 255, 255], align: "right" },
  );
  y = 44;

  // Filters
  text("FILTERS", M, y, { size: 8, bold: true, color: MUTED });
  y += 5;
  const filterLine = filters.length ? filters.join("   ·   ") : "None: every lead in this workspace";
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  const lines = doc.splitTextToSize(safe(filterLine), inner) as string[];
  doc.setTextColor(...INK);
  doc.text(lines, M, y);
  y += lines.length * 4.6 + 5;

  // KPI boxes
  const open = report.byStatus.find((row) => row.key === "active")?.count ?? 0;
  const convertedStage = report.byStage.filter((row) => /convert|won/i.test(`${row.key} ${stageLabel(row.key)}`) && !/lost/i.test(`${row.key} ${stageLabel(row.key)}`)).reduce((sum, row) => sum + row.count, 0);
  const converted = Math.max(convertedStage, report.converted);
  const rate = report.total ? (converted / report.total) * 100 : 0;
  const kpis = [
    { label: "TOTAL LEADS", value: report.total.toLocaleString("en-IN"), note: "Matching the filters" },
    { label: "OPEN", value: open.toLocaleString("en-IN"), note: `${report.total ? Math.round((open / report.total) * 100) : 0}% of total` },
    { label: "CONVERTED", value: converted.toLocaleString("en-IN"), note: `${rate.toFixed(1)}% conversion` },
    { label: "AVERAGE SCORE", value: String(report.averageScore), note: "Out of 100" },
  ];
  const gap = 4;
  const boxW = (inner - gap * 3) / 4;
  kpis.forEach((kpi, index) => {
    const x = M + index * (boxW + gap);
    doc.setDrawColor(...LINE);
    doc.setFillColor(...SOFT);
    doc.roundedRect(x, y, boxW, 24, 2.5, 2.5, "FD");
    text(kpi.label, x + 4, y + 6.5, { size: 7.5, bold: true, color: MUTED });
    text(kpi.value, x + 4, y + 15, { size: 16, bold: true });
    text(kpi.note, x + 4, y + 20.5, { size: 7.5, color: MUTED });
  });
  y += 34;

  // Leads per day
  ensure(62);
  text("Leads per day", M, y, { size: 12, bold: true });
  text(`${formatDay(report.range.from)} – ${formatDay(report.range.to)}`, W - M, y, { size: 9, color: MUTED, align: "right" });
  y += 5;
  const chartH = 40;
  const days: { day: string; count: number }[] = [];
  {
    const counts = new Map(report.byDay.map((row) => [row.day, row.count]));
    const start = new Date(`${report.byDay[0]?.day ?? report.range.from.slice(0, 10)}T00:00:00`);
    const fromDay = new Date(`${report.range.from.slice(0, 10)}T00:00:00`);
    const toDay = new Date(`${report.range.to.slice(0, 10)}T00:00:00`);
    const first = fromDay < start ? fromDay : start;
    for (let d = new Date(first); d <= toDay && days.length < 93; d.setDate(d.getDate() + 1)) {
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      days.push({ day: key, count: counts.get(key) ?? 0 });
    }
  }
  const max = Math.max(1, ...days.map((row) => row.count));
  doc.setDrawColor(...LINE);
  doc.line(M, y + chartH, M + inner, y + chartH);
  const slot = inner / Math.max(1, days.length);
  doc.setFillColor(...brand);
  days.forEach((row, index) => {
    const h = (row.count / max) * (chartH - 4);
    if (h > 0) doc.rect(M + index * slot + slot * 0.15, y + chartH - h, Math.max(0.6, slot * 0.7), h, "F");
  });
  text(`Peak ${max.toLocaleString("en-IN")}`, M, y + 3, { size: 7.5, color: MUTED });
  if (days.length) {
    text(formatDay(`${days[0].day}T00:00:00`), M, y + chartH + 4.5, { size: 7.5, color: MUTED });
    text(formatDay(`${days[days.length - 1].day}T00:00:00`), M + inner, y + chartH + 4.5, { size: 7.5, color: MUTED, align: "right" });
  }
  if (!report.byDay.length) text("No leads were created in this period.", W / 2, y + chartH / 2, { size: 9, color: MUTED, align: "center" });
  y += chartH + 13;

  // Breakdown tables
  const table = (title: string, rows: { label: string; count: number }[]) => {
    if (!rows.length) return;
    ensure(18 + Math.min(rows.length, 4) * 7);
    text(title, M, y, { size: 12, bold: true });
    y += 3;
    doc.setDrawColor(...LINE);
    doc.line(M, y, M + inner, y);
    y += 5;
    text("NAME", M, y, { size: 7.5, bold: true, color: MUTED });
    text("LEADS", M + 112, y, { size: 7.5, bold: true, color: MUTED, align: "right" });
    text("SHARE", M + 132, y, { size: 7.5, bold: true, color: MUTED, align: "right" });
    y += 2.5;
    const top = Math.max(1, ...rows.map((row) => row.count));
    for (const row of rows) {
      ensure(8);
      y += 5;
      const share = report.total ? (row.count / report.total) * 100 : 0;
      text(row.label, M, y, { size: 9.5, maxWidth: 92 });
      text(row.count.toLocaleString("en-IN"), M + 112, y, { size: 9.5, align: "right" });
      text(`${share.toFixed(share > 0 && share < 10 ? 1 : 0)}%`, M + 132, y, { size: 9.5, color: MUTED, align: "right" });
      doc.setFillColor(...LINE);
      doc.roundedRect(M + 138, y - 2.6, inner - 138, 2.6, 1.3, 1.3, "F");
      doc.setFillColor(...brand);
      doc.roundedRect(M + 138, y - 2.6, Math.max(1, ((inner - 138) * row.count) / top), 2.6, 1.3, 1.3, "F");
      y += 1.6;
      doc.setDrawColor(243, 244, 246);
      doc.line(M, y, M + inner, y);
    }
    y += 9;
  };

  table("By stage", report.byStage.map((row) => ({ label: stageLabel(row.key), count: row.count })));
  table("By status", report.byStatus.map((row) => ({ label: statusLabel(row.key), count: row.count })));
  table("By source", report.bySource.map((row) => ({ label: sourceMeta(row.key).label, count: row.count })));
  table("By owner", report.byOwner.map((row) => ({ label: row.name, count: row.count })));

  // Footer on every page
  const pages = doc.getNumberOfPages();
  for (let page = 1; page <= pages; page += 1) {
    doc.setPage(page);
    text("Kyra CRM · Leads report", M, 289, { size: 8, color: MUTED });
    text(`Page ${page} of ${pages}`, W - M, 289, { size: 8, color: MUTED, align: "right" });
  }

  doc.save(`leads-report-${report.generatedAt.slice(0, 10)}.pdf`);
}
