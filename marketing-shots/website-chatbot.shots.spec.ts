import { expect, test } from "@playwright/test";
import { CLINIC, openSite, reply, startChat, WIDGET_BROWSER } from "./widget-site";
import { aspectOf, capture, focusClip, inside, pageArea, PRODUCT, READABLE_WIDTH } from "./shots-helpers";
import { ACCOUNT, API, envelope, stubApp } from "../e2e/support/app-stubs";
import { node, stubFlow, withFeatures } from "./demo-data";
import type { Page } from "@playwright/test";

const DIR = "products/website-chatbot";

test.use(WIDGET_BROWSER);

// /product/website-chatbot: hero + 5 steps, 1280 × 960. Fake data only.


test("probe", async ({ page }) => {
  test.skip(!process.env.PROBE);
  page.on("console", (m) => console.log("console:", m.text().slice(0, 200)));
  page.on("requestfailed", (r) => console.log("failed:", r.url().slice(0, 100), r.failure()?.errorText));
  await page.setViewportSize({ width: 1440, height: 900 });
  const chat = await openSite(page, "dental", CLINIC);
  await page.waitForTimeout(3000);
  await page.screenshot({ path: `${process.env.PROBE}/site-closed.png` });
  await chat.getByRole("button").last().click();
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${process.env.PROBE}/site-open.png` });
});

test("hero", async ({ page }) => {
  await page.setViewportSize({ width: 1120, height: 640 });
  const chat = await openSite(page, "dental", CLINIC);
  await startChat(page, chat);
  await chat.getByRole("button", { name: "Book appointment" }).click();
  await page.waitForTimeout(300);
  await reply(page, chat, "What's your name?", "Priya Raman");
  // The number typed but not sent: the menu, the name and the phone question all stay in view.
  await expect(chat.getByText("best number to reach you")).toBeVisible({ timeout: 15_000 });
  await chat.getByRole("textbox").last().fill("98765 43210");
  await page.waitForTimeout(1200);
  await capture(page, `${DIR}/hero.webp`, PRODUCT, async () => focusClip(page, [page.locator('iframe[title="Chat with us"]')], aspectOf(PRODUCT), { pad: 20, grow: "start" }));
});

/* ───────── Dashboard steps ───────── */

const A = aspectOf(PRODUCT);
const CRM = `/dashboard/account/${ACCOUNT}/chatbot`;
const THEME = { backgroundColor: "#0F766E", userMessageColor: "#FFFFFF", messageColor: "#1F2937", typeface: "Inter", fontSize: 14, avatarUrl: "", showAvatar: true, showLauncher: true, launcherLabel: "Questions? Chat with us", widgetPosition: "bottom-right", roundedCorners: true, showTimestamps: true };
const bot = (id: string, name: string, description: string, status: boolean, flowId: string | null, days: number) => ({
  id,
  name,
  description,
  status,
  flowId,
  createdAt: new Date(Date.now() - days * 86_400_000).toISOString(),
  theme: THEME,
  config: { showBranding: true, enableBrandLabel: false, brandLabelText: "", autoOpenAfterSeconds: 5, showTypingIndicator: true, enableRantingAndFeedback: true, ratingAndFeedback: { rating: 5, feedback: "" } },
  conversation: { showWelcomeMessage: true, welcomeMessage: "Hi! Welcome to Sunrise Dental 😊 How can we help?" },
});
const BOTS = [
  bot("b1", "Appointment desk", "Books check-ups and collects name and phone for the front desk.", true, "f1", 40),
  bot("b2", "Pricing helper", "Answers treatment price questions and sends the price list.", true, "f2", 25),
  bot("b3", "After-hours", "Takes messages at night and hands them to the team in the morning.", false, "f3", 12),
  bot("b4", "Whitening offer", "Runs the January whitening offer on the landing page.", true, "f4", 3),
];

async function stubBots(page: Page) {
  await stubApp(page);
  await withFeatures(page, { CHATBOTS: true });
  await page.route(`${API}/api/chatflow/${ACCOUNT}`, (route) =>
    route.fulfill({ json: envelope({ docs: [{ id: "f1", name: "Appointment booking", status: "published" }, { id: "f2", name: "Price list", status: "published" }, { id: "f3", name: "After-hours message", status: "published" }, { id: "f4", name: "Whitening offer", status: "draft" }] }) }),
  );
  await page.route(`${API}/api/account/${ACCOUNT}/chatbots**`, (route) => route.fulfill({ json: envelope({ docs: BOTS, counts: { total: 4, active: 3 }, pagination: { totalDocs: 4, totalPages: 1 } }) }));
  await page.route(`${API}/api/account/${ACCOUNT}/chatbot/b1`, (route) => route.fulfill({ json: envelope({ docs: BOTS[0] }) }));
}

test("probe crm", async ({ page }) => {
  test.skip(!process.env.PROBE);
  await page.setViewportSize({ width: 1600, height: 1000 });
  await stubBots(page);
  await page.goto(CRM);
  await expect(page.getByText("Appointment desk")).toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${process.env.PROBE}/bots-list.png` });
  await page.goto(`${CRM}/create`);
  await expect(page.getByRole("heading", { name: "New chatbot" })).toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${process.env.PROBE}/bots-create.png`, fullPage: true });
  await page.goto(`${CRM}/b1/builder`);
  await expect(page.getByRole("heading", { name: "Appointment desk" })).toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${process.env.PROBE}/bots-builder.png`, fullPage: true });
});

const preview = (page: Page) => page.getByRole("figure", { name: "Chatbot preview" });

test("step-1 bots", async ({ page }) => {
  // Narrow enough for two cards a row, so the title, button and cards fit a readable crop.
  await page.setViewportSize({ width: 780, height: 900 });
  await stubBots(page);
  await page.goto(CRM);
  await expect(page.getByText("Appointment desk")).toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(800);
  await capture(page, `${DIR}/step-1.webp`, PRODUCT, async () =>
    focusClip(page, [page.getByRole("heading", { name: "Chatbots" }), page.getByText("New chatbot", { exact: true }).first(), page.getByText("Pricing helper", { exact: true }).first()], A, { pad: 20, grow: "end", within: await pageArea(page) }),
    { bottom: true, color: "#F9FAFB" },
  );
});

test("step-2 create", async ({ page }) => {
  // Wide enough for the form + preview layout, so the form column is ~620 px: one readable card.
  await page.setViewportSize({ width: 1500, height: 1000 });
  await stubBots(page);
  await page.goto(`${CRM}/create`);
  await expect(page.getByRole("heading", { name: "New chatbot" })).toBeVisible({ timeout: 30_000 });
  await page.getByLabel("Name").fill("Appointment desk");
  await page.getByRole("radio", { name: "#0D9488" }).first().click();
  await expect(preview(page).getByText("Appointment desk")).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(600);
  const basics = page.locator("section").filter({ has: page.getByRole("heading", { name: "Basics" }) }).first();
  await capture(page, `${DIR}/step-2.webp`, PRODUCT, async () =>
    focusClip(page, [basics.getByRole("heading", { name: "Basics" }), basics.getByRole("switch").first(), basics.getByText("Manage flows")], A, { pad: 24, grow: "end", within: await pageArea(page) }),
    { bottom: true, color: "#F9FAFB" },
  );
});

test("step-4 appearance", async ({ page }) => {
  // Wide enough for the form + preview layout, so the form column is ~620 px: one readable card.
  await page.setViewportSize({ width: 1500, height: 1000 });
  await stubBots(page);
  await page.goto(`${CRM}/b1/builder`);
  await expect(page.getByRole("heading", { name: "Appointment desk" })).toBeVisible({ timeout: 30_000 });
  await page.getByRole("button", { name: "Launcher" }).first().click();
  await page.waitForTimeout(1000);
  const launcher = page.getByRole("region", { name: "Launcher" });
  await capture(page, `${DIR}/step-4.webp`, PRODUCT, async () => focusClip(page, [launcher.getByText("Launcher and position"), launcher.getByText("How the chat opens"), launcher.getByText("Shown while the chat is closed", { exact: false })], A, { pad: 24, grow: "end", within: await pageArea(page) }), { bottom: true, color: "#F9FAFB" });
});

test("step-3 flow", async ({ page }) => {
  await page.setViewportSize({ width: 1700, height: 1100 });
  await stubApp(page);
  const q = (text: string, inputType: string, attribute: string) => ({ type: "question", question: { inputType, text, attribute } });
  await stubFlow(page, {
    name: "Appointment booking",
    nodes: [
      node("n1", "send_message", "Send Message", 0, 40, [{ id: "t1", type: "text", content: "Hi! 👋 Welcome to Sunrise Dental." }]),
      node("n2", "button", "Text Buttons", 370, 10, { type: "interactive", interactive: { type: "button", header: { type: "text", text: "" }, body: { text: "What can we help you with today?" }, footer: { text: "" }, action: { buttons: [{ type: "reply", reply: { id: "b1", title: "Book appointment" } }, { type: "reply", reply: { id: "b2", title: "Pricing" } }, { type: "reply", reply: { id: "b3", title: "Talk to us" } }] } } }),
      node("n3", "question", "Question", 760, 0, q("Great! What's your name?", "text", "name")),
      node("n4", "question", "Question", 1150, 0, q("What's the best number to reach you on?", "phone", "phone")),
      node("n5", "add_tag", "Add Tag", 1150, 620, { type: "add_tag", tag: { name: "appointment-lead" } }),
      node("n6", "send_message", "Send Message", 370, 420, [{ id: "t2", type: "text", content: "Check-ups start at ₹499, cleaning included." }]),
    ],
    edges: [
      { id: "x1", source: "n1", target: "n2" },
      { id: "x2", source: "n2", target: "n3", sourceHandle: "b1" },
      { id: "x3", source: "n2", target: "n6", sourceHandle: "b2" },
      { id: "x4", source: "n3", target: "n4" },
      { id: "x5", source: "n4", target: "n5" },
    ],
  });
  await page.goto("/dashboard/settings/chatflows/f1/flow-builder");
  await expect(page.getByText("Appointment booking").first()).toBeVisible({ timeout: 30_000 });
  // The delete buttons on each connection are editing chrome, not part of the flow.
  await page.addStyleTag({ content: ".react-flow__edgelabel-renderer{display:none!important}" });
  await page.waitForTimeout(1500);
  // Close-up on the start of the flow: welcome → buttons → first question, at full size.
  await capture(page, `${DIR}/step-3.webp`, PRODUCT, async () =>
    focusClip(page, ['.react-flow__node[data-id="n2"]', '.react-flow__node[data-id="n3"]'], A, { pad: 24, maxWidth: READABLE_WIDTH + 40, within: await inside(page, page.locator(".react-flow").first()) }),
  );
});
