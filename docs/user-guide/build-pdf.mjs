// Builds Kyra-CRM-User-Guide.pdf from guide.html and the screenshots in ./shots.
//   node docs/user-guide/build-pdf.mjs
// Each <figure data-shot="name"> gets shots/name.jpg plus its numbered callouts (shots/name.json).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { chromium } from "@playwright/test";

const here = path.dirname(fileURLToPath(import.meta.url));
const shotsDir = path.join(here, "shots");

const shots = {};
for (const file of fs.readdirSync(shotsDir)) {
  if (file.endsWith(".json")) shots[file.replace(/\.json$/, "")] = JSON.parse(fs.readFileSync(path.join(shotsDir, file), "utf8"));
}

const missing = [];
const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto(pathToFileURL(path.join(here, "guide.html")).href, { waitUntil: "networkidle" });

const result = await page.evaluate((shots) => {
  const missing = [];
  for (const fig of Array.from(document.querySelectorAll("figure[data-shot]"))) {
    const name = fig.getAttribute("data-shot");
    const data = shots[name];
    if (!data) {
      missing.push(name);
      continue;
    }
    const frame = document.createElement("div");
    frame.className = "frame";
    const img = document.createElement("img");
    img.src = `shots/${name}.jpg`;
    img.alt = fig.querySelector("figcaption")?.textContent || name;
    frame.appendChild(img);
    // Optional crop: data-crop="top,bottom" (fractions of the height); data-nomenu cuts off the left menu.
    const [t, bt] = (fig.getAttribute("data-crop") || "0,1").split(",").map(Number);
    const l = fig.hasAttribute("data-nomenu") ? 264 / data.width : 0;
    const r = 1;
    const cw = r - l;
    const ch = bt - t;
    frame.style.aspectRatio = `${data.width * cw} / ${data.height * ch}`;
    Object.assign(img.style, {
      position: "absolute",
      width: `${100 / cw}%`,
      height: `${100 / ch}%`,
      left: `${(-l / cw) * 100}%`,
      top: `${(-t / ch) * 100}%`,
      maxWidth: "none",
    });
    const pick = (fig.getAttribute("data-marks") || "").split(",").filter(Boolean).map(Number);
    const marks = data.marks.filter((m) => (!pick.length || pick.includes(m.n)) && m.x + m.w > l && m.y < bt && m.y + m.h > t);
    marks.forEach((m, i) => {
      const n = i + 1;
      const x = Math.max(0, (m.x - l) / cw);
      const y = Math.max(0, (m.y - t) / ch);
      const w = Math.min(1 - x, (m.x + m.w - l) / cw - x);
      const h = Math.min(1 - y, (m.y + m.h - t) / ch - y);
      const box = document.createElement("div");
      box.className = "mark-box";
      Object.assign(box.style, { left: `${x * 100}%`, top: `${y * 100}%`, width: `${w * 100}%`, height: `${h * 100}%` });
      frame.appendChild(box);
      const badge = document.createElement("div");
      badge.className = "badge";
      badge.textContent = String(n);
      Object.assign(badge.style, { left: `${Math.max(x, 0.012) * 100}%`, top: `${Math.max(y, 0.02) * 100}%` });
      frame.appendChild(badge);
      m.shown = n;
    });
    fig.insertBefore(frame, fig.firstChild);
    if (marks.length && !fig.hasAttribute("data-no-legend")) {
      const ol = document.createElement("ol");
      ol.className = "legend";
      for (const m of marks) {
        const li = document.createElement("li");
        li.innerHTML = `<span class="badge static">${m.shown}</span>${m.label}`;
        ol.appendChild(li);
      }
      fig.appendChild(ol);
    }
  }

  // Table of contents from the chapter headings.
  const toc = document.getElementById("toc-list");
  if (toc) {
    for (const h of Array.from(document.querySelectorAll("section.chapter > h1"))) {
      const li = document.createElement("li");
      li.innerHTML = `<a href="#${h.parentElement.id}"><span class="num">${h.dataset.num}</span>${h.textContent}</a>`;
      const subs = Array.from(h.parentElement.querySelectorAll(":scope > h2"));
      if (subs.length) li.innerHTML += `<span class="subs">${subs.map((s) => s.textContent).join(" · ")}</span>`;
      toc.appendChild(li);
    }
  }
  return { missing };
}, shots);

missing.push(...result.missing);
await page.evaluate(() => Promise.all(Array.from(document.images).map((img) => (img.complete ? null : new Promise((r) => (img.onload = img.onerror = r))))));
await page.evaluate(() => document.fonts.ready);

const out = path.join(here, "Kyra-CRM-User-Guide.pdf");
await page.pdf({
  path: out,
  format: "A4",
  printBackground: true,
  displayHeaderFooter: true,
  headerTemplate: "<span></span>",
  footerTemplate:
    '<div style="width:100%;font:8px Inter,Arial,sans-serif;color:#94a3b8;padding:0 14mm;display:flex;justify-content:space-between"><span>Kyra CRM · User guide</span><span><span class="pageNumber"></span></span></div>',
  margin: { top: "14mm", bottom: "16mm", left: "14mm", right: "14mm" },
});
await browser.close();
if (missing.length) console.warn("Screenshots not found:", missing.join(", "));
console.log(`Wrote ${out} (${(fs.statSync(out).size / 1024 / 1024).toFixed(1)} MB)`);
