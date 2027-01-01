import type { Browser } from "@playwright/test";
import path from "node:path";
import { saveWebp, WEBSITE_IMAGES } from "./shots-helpers";

/**
 * Two screenshots side by side on one 920 × 690 board (saved at 1280 × 960, so text stays readable when
 * the website shows it about 675px wide): the website chat on the left, Kyra on the
 * right, each with a short label, and an arrow between them.
 */
export async function splitView(browser: Browser, file: string, left: { png: Buffer; label: string }, right: { png: Buffer; label: string }, accent: string) {
  const page = await browser.newPage({ viewport: { width: 920, height: 690 }, deviceScaleFactor: 2 });
  const src = (png: Buffer) => `data:image/png;base64,${png.toString("base64")}`;
  await page.setContent(`<!doctype html><html><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@500;600&display=swap" rel="stylesheet">
<style>
*{box-sizing:border-box;margin:0}
body{width:920px;height:690px;background:#F3F4F6;font-family:Inter,system-ui,sans-serif;display:grid;grid-template-columns:350px 48px 1fr;padding:26px 28px 28px;column-gap:0}
.col{display:flex;flex-direction:column;gap:14px;min-width:0}
.label{display:inline-flex;align-items:center;gap:8px;font-size:15px;font-weight:600;color:#374151}
.label b{width:24px;height:24px;border-radius:999px;background:${accent};color:#fff;display:grid;place-items:center;font-size:13px}
.card{flex:1;border-radius:18px;overflow:hidden;background:#fff;box-shadow:0 1px 2px #0000000f,0 12px 32px #00000014;border:1px solid #E5E7EB}
.card img{width:100%;height:100%;object-fit:cover;display:block}
.left img{object-position:center bottom}.right img{object-position:left top}
.arrow{align-self:center;justify-self:center;width:40px;height:40px;border-radius:999px;background:#fff;border:1px solid #E5E7EB;display:grid;place-items:center;color:${accent};font-size:20px;box-shadow:0 4px 12px #0000000f;margin-top:28px}
</style></head><body>
<div class="col"><span class="label"><b>1</b>${left.label}</span><div class="card left"><img src="${src(left.png)}"></div></div>
<div class="arrow">→</div>
<div class="col"><span class="label"><b>2</b>${right.label}</span><div class="card right"><img src="${src(right.png)}"></div></div>
</body></html>`);
  await page.waitForLoadState("networkidle").catch(() => undefined);
  await page.evaluate(() => Promise.all(Array.from(document.images).map((i) => i.decode())));
  await page.waitForTimeout(300);
  const png = await page.screenshot();
  await page.close();
  const bytes = await saveWebp(browser, png, path.join(WEBSITE_IMAGES, file), 1280, 960);
  console.log(`${file} ${(bytes / 1024).toFixed(0)} KB · split view`);
}
