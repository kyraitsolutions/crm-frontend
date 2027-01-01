import { expect, test, type Page } from "@playwright/test";
import { ACCOUNT, API, envelope, stubApp } from "../e2e/support/app-stubs";
import { BASE, chatPanel, hideChat, openStudio, tab } from "./ai-studio";
import { withFeatures } from "./demo-data";
import { aspectOf, capture, focusClip, pageArea, PRODUCT } from "./shots-helpers";

// /product/ai-whatsapp-bot: steps 1–4, 1280 × 960 close-ups. The hero is a phone (made in Recraft).

const A = aspectOf(PRODUCT);
const DIR = "products/ai-whatsapp-bot";

test.beforeEach(async ({ page }) => {
  await stubApp(page);
});

test("step-1 connect", async ({ page }) => {
  // The "Not connected" state of Number & connection (Figma N7): the connect card, then the
  // "How connecting works" / "What you'll need" guide, cut with a fade below the first steps.
  await page.setViewportSize({ width: 1320, height: 1000 });
  await withFeatures(page, { WHATSAPP_MESSAGING: true, WHATSAPP_AI_AGENT: true });
  await page.route(`${API}/api/integration/${ACCOUNT}/whatsapp`, (route) => route.fulfill({ json: envelope({ doc: { connected: false } }) }));
  await page.goto("/dashboard/settings/whatsapp");
  const connect = page.getByRole("button", { name: "Connect WhatsApp" });
  await expect(connect).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole("heading", { name: "How connecting works" })).toBeVisible();
  await page.waitForTimeout(1200);
  const card = page.locator(".border-dashed").filter({ has: connect }).last();
  await capture(
    page,
    `${DIR}/step-1.webp`,
    PRODUCT,
    async () =>
      focusClip(page, [card, page.locator('section[aria-labelledby="wa-connect-steps"]'), page.locator('section[aria-labelledby="wa-connect-needs"]')], A, {
        pad: 20,
        grow: "end",
        maxWidth: 800,
        within: await pageArea(page),
      }),
    { bottom: true, color: "#F9FAFB" },
  );
});

test("step-2 FAQs", async ({ page }) => {
  await openStudio(page, 1400, 1100);
  await hideChat(page);
  await tab(page, "Knowledge").click();
  await page.getByRole("button", { name: "Paste text" }).click();
  await page.waitForTimeout(400);
  const card = page.locator("section").filter({ has: page.getByRole("heading", { name: "Knowledge", exact: true }) }).first();
  await card.getByRole("textbox").first().fill("Delivery and care FAQs");
  await card.getByRole("textbox").last().fill(
    "Do you deliver outside Mumbai?\nYes: Pune and Bengaluru in 2–3 days. Free above ₹999.\n\nWhat if a plant arrives damaged?\nSend a photo on WhatsApp within 7 days and we replace it free.\n\nHow often should I water a snake plant?\nEvery 2–3 weeks; let the soil dry out in between.",
  );
  await page.waitForTimeout(400);
  await capture(page, `${DIR}/step-2.webp`, PRODUCT, async () =>
    focusClip(page, [card.getByRole("button", { name: "Crawl page" }), card.getByRole("textbox").first(), card.getByRole("button", { name: "Save" })], A, { pad: 24, grow: "end", within: await pageArea(page) }),
    { bottom: true, color: "#F9FAFB" },
  );
});

test("step-3 skills", async ({ page }) => {
  await openStudio(page, 1400, 1200);
  await hideChat(page);
  await tab(page, "Skills").click();
  await page.getByRole("button", { name: "Expand Capture leads" }).click();
  await page.getByText("Instructions", { exact: true }).locator("xpath=following::textarea[1]").fill("Ask what they want to plant and the balcony size, then offer a free call with our plant expert.");
  await page.waitForTimeout(800);
  await capture(page, `${DIR}/step-3.webp`, PRODUCT, async () =>
    focusClip(page, [page.getByText("Capture leads", { exact: true }).first(), page.getByText("Which city are you in?").first(), page.getByRole("button", { name: "Collapse Capture leads" })], A, { pad: 24, within: await pageArea(page) }),
    { bottom: true, color: "#F9FAFB" },
  );
});

async function whatsappChat(page: Page) {
  let turn = 0;
  await page.route(`${BASE}/runtime/test`, (route) => {
    turn += 1;
    const doc =
      turn === 1
        ? { assistantMessage: "The Monstera (medium, 60 cm) is ₹1,299 with a ceramic pot, and delivery to Pune is free. 🌿\n\nWant a quick call from our plant expert to pick the right size for your balcony?", interactive: { type: "button", body: { text: "" }, action: { buttons: [{ reply: { id: "call", title: "Yes, call me" } }, { reply: { id: "later", title: "Not now" } }] } }, detectedIntent: "price_question", routeTaken: "knowledge" }
        : { assistantMessage: "Done ✅ Riya from our team will call you today between 4 and 6 pm.", detectedIntent: "book_callback", routeTaken: "skill" };
    return route.fulfill({ json: envelope({ doc: { threadId: "t1", latencyMs: 760 + turn * 90, shouldHandoff: false, ...doc } }) });
  });
  const input = chatPanel(page).getByPlaceholder("Type a message");
  await input.fill("How much is the Monstera?");
  await input.press("Enter");
  await chatPanel(page).getByRole("button", { name: "Yes, call me" }).click();
  await expect(chatPanel(page).getByText("Riya from our team")).toBeVisible();
  await page.waitForTimeout(500);
}

test("step-4 test and go live", async ({ page }) => {
  await openStudio(page, 1600, 1200);
  await whatsappChat(page);
  await chatPanel(page).evaluate((el) => {
    (el as HTMLElement).style.height = "600px";
    (el as HTMLElement).style.maxHeight = "600px";
  });
  await tab(page, "Voice").click();
  await page.waitForTimeout(600);
  // The chat is the story here: hide the settings behind it so no half-cut fields show.
  await chatPanel(page).getByText("Riya from our team").scrollIntoViewIfNeeded();
  await page.evaluate(() => {
    const chat = document.querySelector('[aria-label="Test your agent"]');
    for (const el of Array.from(document.querySelectorAll<HTMLElement>("section, [role=tablist]"))) if (!chat?.contains(el)) el.style.visibility = "hidden";
    // Off the window edge, so the crop can centre it.
    Object.assign((chat as HTMLElement).style, { transform: "translateX(-320px)", position: "relative", zIndex: "60" });
  });
  await capture(page, `${DIR}/step-4.webp`, PRODUCT, async () =>
    focusClip(page, [chatPanel(page)], A, { pad: 16, within: await pageArea(page) }),
    { bottom: true, color: "#F9FAFB" },
  );
});
