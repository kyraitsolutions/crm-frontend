import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { Browser, Locator, Page } from "@playwright/test";

export const WEBSITE_IMAGES = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../product-website/public/images");

/** Blurs every email address and phone number on the page (fake data, blurred anyway). */
export async function blurPersonalDetails(page: Page) {
  await page.evaluate(() => {
    const pattern = /([\w.+-]+@[\w-]+\.[\w.-]+)|(\+?\d[\d\s-]{8,}\d)/g;
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const hits: Text[] = [];
    while (walker.nextNode()) {
      const node = walker.currentNode as Text;
      pattern.lastIndex = 0;
      if (node.parentElement?.closest("[data-pii-blur]")) continue;
      if (pattern.test(node.data)) hits.push(node);
    }
    for (const node of hits) {
      const holder = document.createElement("span");
      let last = 0;
      node.data.replace(pattern, (match, _e, _p, offset: number) => {
        holder.append(node.data.slice(last, offset));
        const blur = document.createElement("span");
        blur.dataset.piiBlur = "";
        blur.textContent = match;
        blur.style.filter = "blur(5px)";
        blur.style.userSelect = "none";
        holder.append(blur);
        last = offset + match.length;
        return match;
      });
      holder.append(node.data.slice(last));
      node.replaceWith(...Array.from(holder.childNodes));
    }
    for (const input of Array.from(document.querySelectorAll<HTMLInputElement>("input, textarea"))) {
      pattern.lastIndex = 0;
      if (pattern.test(input.value)) input.style.filter = "blur(5px)";
    }
  });
}

/** Hides toasts, focus rings and the caret so a shot looks calm. */
export async function tidy(page: Page, keepToasts = false) {
  await page.addStyleTag({
    content: `*{caret-color:transparent!important} ${keepToasts ? "" : "[data-sonner-toaster],[data-sonner-toast],.Toastify{display:none!important}"} .react-flow .react-flow__controls,.react-flow .react-flow__minimap,.react-flow .react-flow__attribution{display:none!important}`,
  });
  await page.evaluate(() => {
    (document.activeElement as HTMLElement | null)?.blur();
    document.querySelectorAll(".react-flow__minimap, .react-flow__controls, .react-flow__attribution").forEach((el) => el.remove());
  });
  await page.mouse.move(0, 0);
}

export type Clip = { x: number; y: number; width: number; height: number };

type FocusOptions = {
  /** Space around the focus, CSS px. */
  pad?: number;
  /** Which way the crop grows to reach the aspect ratio. */
  grow?: "center" | "start" | "end";
  /** Keep the crop inside this element (e.g. the page area, so no sidebar or top bar leaks in). */
  within?: Clip;
  /** Never crop narrower than this (CSS px), so a small menu keeps its context. */
  minWidth?: number;
  /** Never crop wider than this (CSS px): the focus is cut at its right / bottom edge instead. */
  maxWidth?: number;
};

/**
 * The website shows step images about 680 px wide, so a crop wider than this shrinks the UI
 * text below its real size. Aim for 600–720 px of UI per image: one card or one control group.
 */
export const READABLE_WIDTH = 720;

/**
 * A crop around the given elements (union of their boxes), padded, then grown to `aspect`
 * and kept inside the window. This is the "close-up": only what the image is about.
 */
export async function focusClip(page: Page, targets: (string | Locator)[], aspect: number, options: FocusOptions = {}): Promise<Clip> {
  const pad = options.pad ?? 16;
  const boxes: Clip[] = [];
  for (const target of targets) {
    const locator = typeof target === "string" ? page.locator(target) : target;
    // Every match counts (e.g. all flow nodes); pass .first() to use one.
    const rects = await locator.evaluateAll((els) =>
      els.map((el) => el.getBoundingClientRect()).filter((r) => r.width > 0 && r.height > 0).map((r) => ({ x: r.x, y: r.y, width: r.width, height: r.height })),
    );
    boxes.push(...rects);
  }
  if (!boxes.length) throw new Error("No focus element found");
  const view = page.viewportSize()!;
  let x1 = Math.min(...boxes.map((b) => b.x)) - pad;
  let y1 = Math.min(...boxes.map((b) => b.y)) - pad;
  const x2 = Math.max(...boxes.map((b) => b.x + b.width)) + pad;
  const y2 = Math.max(...boxes.map((b) => b.y + b.height)) + pad;
  let w = x2 - x1;
  let h = y2 - y1;
  if (options.minWidth && w < options.minWidth) {
    x1 -= (options.minWidth - w) / 2;
    w = options.minWidth;
  }
  if (w / h < aspect) {
    const add = h * aspect - w;
    const before = options.grow === "start" ? add : options.grow === "end" ? 0 : add / 2;
    x1 -= before;
    w += add;
  } else {
    const add = w / aspect - h;
    const before = options.grow === "start" ? add : options.grow === "end" ? 0 : add / 2;
    y1 -= before;
    h += add;
  }
  if (options.maxWidth && w > options.maxWidth) {
    // Keep the start of the focus; cut what runs past the right / bottom edge.
    const cx = options.grow === "center" ? (w - options.maxWidth) / 2 : 0;
    x1 += cx;
    w = options.maxWidth;
    h = w / aspect;
  }
  // Too big for the window: shrink around the top-left of the focus.
  if (w > view.width) { w = view.width; h = w / aspect; }
  if (h > view.height) { h = view.height; w = h * aspect; }
  let bounds = { x: 0, y: 0, width: view.width, height: view.height };
  if (options.within) {
    const b = options.within;
    {
      const x = Math.max(0, b.x), y = Math.max(0, b.y);
      bounds = { x, y, width: Math.min(view.width, b.x + b.width) - x, height: Math.min(view.height, b.y + b.height) - y };
    }
  }
  if (w > bounds.width) { w = bounds.width; h = w / aspect; }
  if (h > bounds.height) { h = bounds.height; w = h * aspect; }
  x1 = Math.min(Math.max(bounds.x, x1), bounds.x + bounds.width - w);
  y1 = Math.min(Math.max(bounds.y, y1), bounds.y + bounds.height - h);
  return { x: Math.round(x1), y: Math.round(y1), width: Math.round(w), height: Math.round(h) };
}

/** Scales a screenshot to exactly width × height and saves it as WebP (under ~250 KB). No frame. */
export type Fade = { right?: boolean; bottom?: boolean; color?: string };

export async function saveWebp(browser: Browser, png: Buffer, outFile: string, width: number, height: number, fade: Fade = {}) {
  const page = await browser.newPage({ viewport: { width: 400, height: 300 } });
  const dataUrl = `data:image/png;base64,${png.toString("base64")}`;
  const webp = await page.evaluate(
    async ({ dataUrl, width, height, fade }) => {
      const img = new Image();
      img.src = dataUrl;
      await img.decode();
      const c = document.createElement("canvas");
      c.width = width;
      c.height = height;
      const g = c.getContext("2d")!;
      g.imageSmoothingQuality = "high";
      g.drawImage(img, 0, 0, width, height);
      // Soft fade where the content carries on past the crop (a table, a list).
      const color = fade.color ?? "#ffffff";
      const ramp = (gr: CanvasGradient) => {
        gr.addColorStop(0, color + "00");
        gr.addColorStop(0.6, color + "c0");
        gr.addColorStop(1, color);
        return gr;
      };
      if (fade.right) {
        const size = width * 0.1;
        g.fillStyle = ramp(g.createLinearGradient(width - size, 0, width, 0));
        g.fillRect(width - size, 0, size, height);
      }
      if (fade.bottom) {
        const size = height * 0.14;
        g.fillStyle = ramp(g.createLinearGradient(0, height - size, 0, height));
        g.fillRect(0, height - size, width, size);
      }
      for (const q of [0.92, 0.86, 0.8, 0.72]) {
        const url = c.toDataURL("image/webp", q);
        if (url.length * 0.75 < 250_000 || q === 0.72) return url;
      }
      return "";
    },
    { dataUrl, width, height, fade },
  );
  await page.close();
  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  fs.writeFileSync(outFile, Buffer.from(webp.split(",")[1], "base64"));
  return fs.statSync(outFile).size;
}

/** Screenshot of a region (CSS px) at the page's device scale. */
export async function shotOf(page: Page, clip: Clip) {
  return page.screenshot({ clip, animations: "disabled" });
}

/** The page area: right of the sidebar and below the top bar (so no app chrome leaks into a crop). */
export async function pageArea(page: Page): Promise<Clip> {
  return page.evaluate(() => {
    const nav = document.querySelector('nav[aria-label="Main"]')?.getBoundingClientRect();
    let bar: Element | null = document.querySelector('button[aria-label="Quick add"]');
    while (bar && bar.getBoundingClientRect().width < 600) bar = bar.parentElement;
    const x = nav && nav.width > 0 && nav.left < 10 ? nav.right : 0;
    const y = bar ? bar.getBoundingClientRect().bottom : 0;
    return { x, y, width: window.innerWidth - x, height: window.innerHeight - y };
  });
}

/** Just inside an element's border (so its edge and whatever is around it stay out). */
export async function inside(page: Page, locator: Locator): Promise<Clip> {
  const box = (await locator.boundingBox())!;
  const view = page.viewportSize()!;
  const x = box.x + 1, y = box.y + 1;
  return { x, y, width: Math.min(view.width, box.x + box.width - 1) - x, height: Math.min(view.height, box.y + box.height - 1) - y };
}

/**
 * Tidies the page, blurs emails and numbers, crops to `clip()` and saves
 * product-website/public/images/<file> at width × height. RAW_DIR also keeps the full screen.
 */
export async function capture(page: Page, file: string, size: { width: number; height: number }, clip: () => Promise<Clip>, fade: Fade = {}, keepToasts = false) {
  await tidy(page, keepToasts);
  await blurPersonalDetails(page);
  await page.waitForTimeout(400);
  if (process.env.RAW_DIR) {
    fs.mkdirSync(process.env.RAW_DIR, { recursive: true });
    await page.screenshot({ path: path.join(process.env.RAW_DIR, file.replace(/[\\/]/g, "__").replace(".webp", ".png")) });
  }
  const box = await clip();
  const png = await shotOf(page, box);
  const bytes = await saveWebp(page.context().browser()!, png, path.join(WEBSITE_IMAGES, file), size.width, size.height, fade);
  const note = size === HOME || box.width <= READABLE_WIDTH + 40 ? "" : `  ⚠ wider than ${READABLE_WIDTH}px: text will look small on the website`;
  console.log(`${file} ${(bytes / 1024).toFixed(0)} KB · crop ${box.width}×${box.height}${note}`);
}

export const HOME = { width: 1600, height: 1000 };
export const PRODUCT = { width: 1280, height: 960 };
export const aspectOf = (size: { width: number; height: number }) => size.width / size.height;

/**
 * Soft white veil over the page behind an open popover, menu or dialog, so the eye lands on it.
 * Popper/portal layers (Radix) stay above the veil.
 */
export async function spotlight(page: Page, strength = 0.62) {
  await page.evaluate((strength) => {
    const veil = document.createElement("div");
    veil.dataset.shotVeil = "";
    Object.assign(veil.style, { position: "fixed", inset: "0", background: `rgba(255,255,255,${strength})`, zIndex: "45", pointerEvents: "none" });
    document.body.appendChild(veil);
    document.querySelectorAll<HTMLElement>("[data-radix-popper-content-wrapper], [role=dialog], [role=menu], [role=listbox]").forEach((el) => {
      const layer = (el.closest("[data-radix-popper-content-wrapper]") as HTMLElement) ?? el;
      layer.style.zIndex = "60";
    });
  }, strength);
}
