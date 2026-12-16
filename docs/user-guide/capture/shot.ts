import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { Locator, Page } from "@playwright/test";

export const SHOTS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../shots");
fs.mkdirSync(SHOTS, { recursive: true });

/** The signed-in demo user. Their name is blurred everywhere, as a real user's would be. */
export const PROFILE_NAMES = ["Aanya Sharma", "Aanya", "Sharma", "E2E User", "E2E"];

export type Mark = { target: Locator; label: string };

/**
 * Blurs personal details: the signed-in user's name, phone numbers and email addresses.
 * Draws frosted boxes in a separate layer on top of the page (the page itself is not edited,
 * so React never notices), then the screenshot is taken.
 */
async function maskPersonalDetails(page: Page, extraSelectors: string[]) {
  await page.evaluate(
    ({ names, extraSelectors }) => {
      document.getElementById("__guide-mask")?.remove();
      const layer = document.createElement("div");
      layer.id = "__guide-mask";
      layer.style.cssText = "position:fixed;inset:0;pointer-events:none;z-index:2147483647";

      const phone = String.raw`\+\d{1,3}[\s-]?\d[\d\s-]{6,}\d|\b\d{10,13}\b`;
      const email = String.raw`[\w.+-]+@[\w-]+(\.[\w-]+)+`;
      const name = names.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|");
      const re = new RegExp(`${phone}|${email}|\\b(?:${name})\\b`, "g");

      const boxes: DOMRect[] = [];
      const visible = (el: Element | null) => {
        for (let node = el; node; node = node.parentElement) {
          const s = getComputedStyle(node);
          if (s.visibility === "hidden" || s.display === "none" || Number(s.opacity) === 0) return false;
        }
        return true;
      };

      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const text = node.textContent || "";
        if (!text.trim() || !visible(node.parentElement)) continue;
        if (node.parentElement?.closest("script,style,#__guide-mask,[data-guide-keep]")) continue;
        re.lastIndex = 0;
        for (let m = re.exec(text); m; m = re.exec(text)) {
          const range = document.createRange();
          range.setStart(node, m.index);
          range.setEnd(node, m.index + m[0].length);
          // Skip text hidden under something else (a panel or dialog on top of it).
          const parent = node.parentElement!;
          for (const r of Array.from(range.getClientRects())) {
            const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
            if (top && (parent.contains(top) || top.contains(parent))) boxes.push(r);
          }
        }
      }
      for (const input of Array.from(document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>("input,textarea"))) {
        re.lastIndex = 0;
        if (input.value && re.test(input.value) && visible(input) && !input.closest("[data-guide-keep]")) {
          const r = input.getBoundingClientRect();
          boxes.push(new DOMRect(r.left + 8, r.top + 6, Math.max(0, r.width - 16), Math.max(0, r.height - 12)));
        }
      }
      for (const el of Array.from(document.querySelectorAll(extraSelectors.join(",") || "__none__"))) {
        if (visible(el)) boxes.push(el.getBoundingClientRect());
      }

      for (const r of boxes) {
        if (r.width < 2 || r.height < 2) continue;
        const box = document.createElement("div");
        box.style.cssText = [
          "position:absolute",
          `left:${r.left - 2}px`,
          `top:${r.top - 1}px`,
          `width:${r.width + 4}px`,
          `height:${r.height + 2}px`,
          "backdrop-filter:blur(5px)",
          "-webkit-backdrop-filter:blur(5px)",
          "background:rgba(148,163,184,.28)",
          "border-radius:4px",
        ].join(";");
        layer.appendChild(box);
      }
      document.body.appendChild(layer);
    },
    { names: PROFILE_NAMES, extraSelectors },
  );
}

/**
 * Saves shots/<name>.jpg and shots/<name>.json (the numbered callouts, as fractions of the
 * picture, so the guide can draw them at any size).
 */
export async function shot(
  page: Page,
  name: string,
  opts: { marks?: Mark[]; clip?: Locator; mask?: string[]; settle?: number; noMask?: boolean; keepFocus?: boolean } = {},
) {
  await page.waitForTimeout(opts.settle ?? 600);
  if (!opts.keepFocus) await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur?.());
  if (!opts.noMask) await maskPersonalDetails(page, opts.mask ?? []);

  const view = page.viewportSize()!;
  const area = opts.clip ? (await opts.clip.boundingBox())! : { x: 0, y: 0, width: view.width, height: view.height };
  const marks = [];
  for (const [i, mark] of (opts.marks ?? []).entries()) {
    const box = await mark.target.first().boundingBox({ timeout: 3000 }).catch(() => null);
    if (!box) {
      console.warn(`[guide] ${name}: callout ${i + 1} "${mark.label}" not found`);
      continue;
    }
    marks.push({
      n: i + 1,
      label: mark.label,
      x: (box.x - area.x) / area.width,
      y: (box.y - area.y) / area.height,
      w: box.width / area.width,
      h: box.height / area.height,
    });
  }

  const file = path.join(SHOTS, `${name}.jpg`);
  if (opts.clip) await opts.clip.screenshot({ path: file, type: "jpeg", quality: 80 });
  else await page.screenshot({ path: file, type: "jpeg", quality: 80 });
  fs.writeFileSync(path.join(SHOTS, `${name}.json`), JSON.stringify({ width: area.width, height: area.height, marks }, null, 2));
  await page.evaluate(() => document.getElementById("__guide-mask")?.remove());
}
