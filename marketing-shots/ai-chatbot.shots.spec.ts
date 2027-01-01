import { test } from "@playwright/test";
import { stubApp } from "../e2e/support/app-stubs";
import { hideChat, KNOWLEDGE, openStudio, tab } from "./ai-studio";
import { aspectOf, capture, focusClip, pageArea, PRODUCT } from "./shots-helpers";

// /product/ai-chatbot: steps 1–4 from the AI agent studio, 1280 × 960 close-ups. Fake data only.

const A = aspectOf(PRODUCT);
const DIR = "products/ai-chatbot";

test.beforeEach(async ({ page }) => {
  await stubApp(page);
});

test("step-1 profile", async ({ page }) => {
  await openStudio(page, 1400, 1100);
  await hideChat(page);
  await page.waitForTimeout(300);
  // The business profile card: who the agent is and what it says first.
  const profile = page.locator("section").filter({ has: page.getByRole("heading", { name: "Business profile" }) }).first();
  await capture(page, `${DIR}/step-1.webp`, PRODUCT, async () =>
    focusClip(page, [profile], A, { pad: 20, within: await pageArea(page) }),
  );
});

test("step-2 add sources", async ({ page }) => {
  KNOWLEDGE.unshift(KNOWLEDGE.pop()!); // the page being read sits on top
  await openStudio(page, 1400, 1100);
  await hideChat(page);
  await tab(page, "Knowledge").click();
  await page.getByRole("button", { name: "Crawl page" }).click();
  await page.getByPlaceholder("https://example.com").fill("urbanleaf.example/balcony-makeover");
  await page.waitForTimeout(500);
  const card = page.locator("section").filter({ has: page.getByRole("heading", { name: "Knowledge", exact: true }) }).first();
  await capture(page, `${DIR}/step-2.webp`, PRODUCT, async () =>
    focusClip(page, [card.getByRole("heading", { name: "Knowledge", exact: true }), page.getByPlaceholder("https://example.com"), page.getByText("balcony-makeover").first()], A, { pad: 24, grow: "end", within: await pageArea(page) }),
    { bottom: true, color: "#F9FAFB" },
  );
  KNOWLEDGE.push(KNOWLEDGE.shift()!);
});

test("step-3 knowledge", async ({ page }) => {
  await openStudio(page, 1400, 1300);
  await hideChat(page);
  await tab(page, "Knowledge").click();
  await page.waitForTimeout(500);
  await capture(page, `${DIR}/step-3.webp`, PRODUCT, async () =>
    focusClip(page, [page.getByText("Shipping policy.pdf").first(), page.getByText("Returns and replacements").first()], A, { pad: 28, grow: "end", within: await pageArea(page) }),
    { bottom: true, color: "#F9FAFB" },
  );
});

test("step-4 voice", async ({ page }) => {
  await openStudio(page, 1400, 1300);
  await hideChat(page);
  await tab(page, "Voice").click();
  await page.waitForTimeout(500);
  const voice = page.locator("section").filter({ has: page.getByRole("heading", { name: "Voice", exact: true }) }).first();
  await capture(page, `${DIR}/step-4.webp`, PRODUCT, async () => focusClip(page, [voice], A, { pad: 20, grow: "end", within: await pageArea(page) }), { bottom: true, color: "#F9FAFB" });
});
