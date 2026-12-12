/**
 * Small A4 report builder on jsPDF (loaded only when someone downloads a report): a brand header,
 * KPI boxes, bar charts, ranked bars and tables, with page breaks and a footer on every page.
 * Used by the WhatsApp marketing reports; any module can build its own report with it.
 */

type TRgb = [number, number, number];
const INK: TRgb = [17, 24, 39];
const MUTED: TRgb = [107, 114, 128];
const LINE: TRgb = [229, 231, 235];
const SOFT: TRgb = [249, 250, 251];
const W = 210;
const H = 297;
const M = 16;
const INNER = W - M * 2;

export const hexToRgb = (hex: string): TRgb => {
  const clean = hex.replace("#", "");
  const full = clean.length === 3 ? clean.split("").map((c) => c + c).join("") : clean;
  const value = Number.parseInt(full.slice(0, 6), 16);
  return Number.isNaN(value) ? [219, 39, 119] : [(value >> 16) & 255, (value >> 8) & 255, value & 255];
};

/** The workspace brand colour as RGB (the CSS token may be oklch, so the browser converts it). */
export const brandRgb = (): TRgb => {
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
export const pdfSafe = (text: string) =>
  String(text ?? "")
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[→]/g, "->")
    .replace(/[^\x20-\x7E\u00A0-\u00FF\u2013\u2014\u00B7\u2022\u2026\u201C\u201D\u2018\u2019]/g, "?");

type TText = { size?: number; bold?: boolean; color?: TRgb; align?: "left" | "right" | "center"; maxWidth?: number };
export type TPdfColumn = { label: string; width: number; align?: "left" | "right" };

export async function createPdfReport({ title, subtitle, meta, footer }: { title: string; subtitle?: string; meta?: string; footer?: string }) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const brand = brandRgb();
  let y = 0;

  const text = (value: string, x: number, top: number, o: TText = {}) => {
    doc.setFont("helvetica", o.bold ? "bold" : "normal");
    doc.setFontSize(o.size ?? 10);
    doc.setTextColor(...(o.color ?? INK));
    doc.text(pdfSafe(value), x, top, { align: o.align ?? "left", maxWidth: o.maxWidth });
  };
  const ensure = (space: number) => {
    if (y + space > H - 18) {
      doc.addPage();
      y = 20;
    }
  };
  const heading = (value: string, right?: string) => {
    ensure(16);
    text(value, M, y, { size: 12, bold: true });
    if (right) text(right, W - M, y, { size: 8.5, color: MUTED, align: "right" });
    y += 5;
  };

  doc.setFillColor(...brand);
  doc.rect(0, 0, W, 34, "F");
  text(title, M, 15, { size: 19, bold: true, color: [255, 255, 255], maxWidth: INNER - 60 });
  if (subtitle) text(subtitle, M, 23, { size: 10.5, color: [255, 255, 255], maxWidth: INNER - 60 });
  if (meta) text(meta, W - M, 23, { size: 8.5, color: [255, 255, 255], align: "right" });
  y = 44;

  const api = {
    doc,
    /** A line of small grey text, e.g. filters or the period. */
    note(value: string) {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.setTextColor(...MUTED);
      const lines = doc.splitTextToSize(pdfSafe(value), INNER) as string[];
      ensure(lines.length * 4.4 + 3);
      doc.text(lines, M, y);
      y += lines.length * 4.4 + 3;
      return api;
    },
    /** Up to 4 boxes per row. */
    kpis(items: { label: string; value: string; note?: string }[]) {
      const perRow = Math.min(4, Math.max(1, items.length));
      const gap = 4;
      const boxW = (INNER - gap * (perRow - 1)) / perRow;
      for (let i = 0; i < items.length; i += perRow) {
        ensure(30);
        items.slice(i, i + perRow).forEach((kpi, index) => {
          const x = M + index * (boxW + gap);
          doc.setDrawColor(...LINE);
          doc.setFillColor(...SOFT);
          doc.roundedRect(x, y, boxW, 24, 2.5, 2.5, "FD");
          text(kpi.label.toUpperCase(), x + 4, y + 6.5, { size: 7, bold: true, color: MUTED, maxWidth: boxW - 8 });
          text(kpi.value, x + 4, y + 15, { size: 15, bold: true, maxWidth: boxW - 8 });
          if (kpi.note) text(kpi.note, x + 4, y + 20.5, { size: 7.2, color: MUTED, maxWidth: boxW - 8 });
        });
        y += 29;
      }
      y += 3;
      return api;
    },
    /** Vertical bars, e.g. sends per day or reads per hour. */
    columns(title: string, values: number[], options: { first?: string; last?: string; right?: string; empty?: string; height?: number } = {}) {
      const chartH = options.height ?? 36;
      heading(title, options.right);
      ensure(chartH + 10);
      const max = Math.max(1, ...values);
      doc.setDrawColor(...LINE);
      doc.line(M, y + chartH, M + INNER, y + chartH);
      const slot = INNER / Math.max(1, values.length);
      doc.setFillColor(...brand);
      values.forEach((v, i) => {
        const h = (v / max) * (chartH - 4);
        if (h > 0) doc.rect(M + i * slot + slot * 0.15, y + chartH - h, Math.max(0.6, slot * 0.7), h, "F");
      });
      text(`Peak ${max.toLocaleString("en-IN")}`, M, y + 3, { size: 7.5, color: MUTED });
      if (options.first) text(options.first, M, y + chartH + 4.5, { size: 7.5, color: MUTED });
      if (options.last) text(options.last, M + INNER, y + chartH + 4.5, { size: 7.5, color: MUTED, align: "right" });
      if (!values.some(Boolean)) text(options.empty ?? "No activity in this period.", W / 2, y + chartH / 2, { size: 9, color: MUTED, align: "center" });
      y += chartH + 12;
      return api;
    },
    /** Ranked rows with a bar: funnel steps, failure reasons, sources. */
    bars(title: string, rows: { label: string; value: number; display?: string; note?: string }[], options: { right?: string; empty?: string } = {}) {
      heading(title, options.right);
      if (!rows.length) {
        text(options.empty ?? "Nothing to show.", M, y + 3, { size: 9, color: MUTED });
        y += 10;
        return api;
      }
      const top = Math.max(1, ...rows.map((r) => r.value));
      for (const row of rows) {
        ensure(row.note ? 11 : 8);
        y += 4.5;
        text(row.label, M, y, { size: 9.5, maxWidth: 70 });
        text(row.display ?? row.value.toLocaleString("en-IN"), M + 100, y, { size: 9.5, align: "right" });
        doc.setFillColor(...LINE);
        doc.roundedRect(M + 106, y - 2.6, INNER - 106, 2.6, 1.3, 1.3, "F");
        doc.setFillColor(...brand);
        doc.roundedRect(M + 106, y - 2.6, Math.max(1, ((INNER - 106) * row.value) / top), 2.6, 1.3, 1.3, "F");
        if (row.note) {
          y += 4;
          text(row.note, M, y, { size: 7.5, color: MUTED, maxWidth: 96 });
        }
        y += 2;
        doc.setDrawColor(243, 244, 246);
        doc.line(M, y, M + INNER, y);
      }
      y += 8;
      return api;
    },
    /** A table; column widths in mm should add up to about 178. */
    table(title: string, columns: TPdfColumn[], rows: string[][], options: { right?: string; empty?: string } = {}) {
      heading(title, options.right);
      const header = () => {
        doc.setDrawColor(...LINE);
        doc.line(M, y - 1, M + INNER, y - 1);
        let x = M;
        y += 3.5;
        for (const c of columns) {
          text(c.label.toUpperCase(), c.align === "right" ? x + c.width - 1 : x, y, { size: 7, bold: true, color: MUTED, align: c.align ?? "left" });
          x += c.width;
        }
        y += 2;
      };
      header();
      if (!rows.length) {
        y += 4;
        text(options.empty ?? "Nothing to show.", M, y, { size: 9, color: MUTED });
        y += 8;
        return api;
      }
      for (const row of rows) {
        if (y + 8 > H - 18) {
          doc.addPage();
          y = 20;
          header();
        }
        y += 5;
        let x = M;
        row.forEach((cell, i) => {
          const c = columns[i];
          if (!c) return;
          let value = pdfSafe(cell ?? "");
          doc.setFont("helvetica", "normal");
          doc.setFontSize(8.8);
          while (value.length > 3 && doc.getTextWidth(value) > c.width - 2) value = `${value.slice(0, -2)}…`;
          text(value, c.align === "right" ? x + c.width - 1 : x, y, { size: 8.8, align: c.align ?? "left" });
          x += c.width;
        });
        y += 1.8;
        doc.setDrawColor(243, 244, 246);
        doc.line(M, y, M + INNER, y);
      }
      y += 8;
      return api;
    },
    save(filename: string) {
      const pages = doc.getNumberOfPages();
      for (let page = 1; page <= pages; page += 1) {
        doc.setPage(page);
        text(footer ?? `Kyra CRM · ${title}`, M, 289, { size: 8, color: MUTED });
        text(`Page ${page} of ${pages}`, W - M, 289, { size: 8, color: MUTED, align: "right" });
      }
      doc.save(filename);
    },
  };
  return api;
}
