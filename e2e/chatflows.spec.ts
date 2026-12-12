import { expect, test, type Page } from "@playwright/test";
import { ACCOUNT, API, clippedContent, envelope, growToContent, stubApp } from "./support/app-stubs";

// Automation › Chatflows: list (status tabs, usage, actions) and the flow editor, light + dark.

const LIST = `${API}/api/chatflow/${ACCOUNT}`;

const node = (id: string, type: string, label: string, x: number, y: number, payload: unknown) => ({ id, type, position: { x, y }, data: { label, type, payload } });
const NODES = [
  node("n1", "send_message", "Send Message", 0, 40, [{ id: "e1", type: "text", content: "Hi! Welcome to Studio North. 👋" }]),
  node("n2", "button", "Text Buttons", 440, 0, {
    type: "interactive",
    interactive: {
      type: "button",
      header: { type: "text", text: "" },
      body: { text: "What can we help you with?" },
      footer: { text: "" },
      action: {
        buttons: [
          { type: "reply", reply: { id: "b1", title: "Pricing" } },
          { type: "reply", reply: { id: "b2", title: "Book a demo" } },
          { type: "reply", reply: { id: "b3", title: "Talk to a person" } },
        ],
      },
    },
  }),
  node("n3", "question", "Ask Question", 900, -260, { type: "question", question: { text: "What's your work email?", inputType: "email", required: true, attribute: "email", retryMessage: "That doesn't look like an email.", maxAttempts: 2, options: [] } }),
  node("n4", "add_tag", "Add Tag", 1360, -200, { type: "add_tag", tag: { name: "demo-request" } }),
  node("n5", "handoff", "Request Intervention", 900, 260, { type: "handoff", handoff: { note: "Wants a person", reason: "", priority: "normal", customerMessage: "Connecting you to our team." } }),
];
const EDGES = [
  { id: "x1", source: "n1", target: "n2" },
  { id: "x2", source: "n2", target: "n3", sourceHandle: "b2" },
  { id: "x3", source: "n3", target: "n4" },
  { id: "x4", source: "n2", target: "n5", sourceHandle: "b3" },
];

const SUMMARIES = [
  { id: "f1", name: "Lead capture", description: "Greets visitors, offers pricing / demo / a person and saves the email.", status: "published", steps: 5, version: 4, createdAt: "2026-11-02T10:00:00.000Z", updatedAt: "2026-12-11T09:30:00.000Z", usage: { chatbots: [{ id: "b1", name: "Website help" }], whatsapp: true } },
  { id: "f2", name: "Order status", description: "", status: "draft", steps: 3, version: 1, createdAt: "2026-12-01T10:00:00.000Z", updatedAt: "2026-12-10T15:00:00.000Z", usage: { chatbots: [], whatsapp: false } },
  { id: "f3", name: "Diwali offer", description: "Seasonal promo flow.", status: "archived", steps: 6, version: 7, createdAt: "2026-10-12T10:00:00.000Z", updatedAt: "2026-11-15T15:00:00.000Z", usage: { chatbots: [], whatsapp: false } },
];

async function stub(page: Page) {
  await stubApp(page);
  await page.route(`${API}/api/subscription`, (route) =>
    route.fulfill({
      json: envelope({ doc: { isExpired: false, isActive: true, features: { CHATBOTS: true }, limits: {}, usage: {}, plan: { name: "Pro" }, trial: { daysRemaining: 0 }, expirationPrompt: { shouldShow: false } } }),
    }),
  );
  await page.route(`${LIST}?**`, (route) => route.fulfill({ json: envelope({ docs: SUMMARIES, counts: { all: 3, draft: 1, published: 1, archived: 1 }, pagination: { totalDocs: 3, totalPages: 1 } }) }));
  await page.route(`${LIST}/flow/f1`, (route) =>
    route.request().method() === "GET"
      ? route.fulfill({ json: envelope({ doc: { id: "f1", name: "Lead capture", status: "published", version: 4, nodes: NODES, edges: EDGES, updatedAt: "2026-12-11T09:30:00.000Z" } }) })
      : route.fulfill({ json: envelope({ doc: { id: "f1", name: "Lead capture", status: "published", version: 5 } }) }),
  );
}

async function shoot(page: Page, name: string, width: number, grow = true) {
  if (grow) await growToContent(page, width);
  await page.screenshot({ path: `test-results/chatflows-${name}.png` });
  await page.evaluate(() => document.documentElement.classList.add("dark"));
  await page.waitForTimeout(500);
  await page.screenshot({ path: `test-results/chatflows-${name}-dark.png` });
  await page.evaluate(() => document.documentElement.classList.remove("dark"));
}

for (const size of [
  { name: "desktop", width: 1440, height: 900 },
  { name: "phone", width: 390, height: 844 },
]) {
  test(`Chatflows list and editor (${size.name})`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize(size);
    await stub(page);

    await page.goto("/dashboard/settings/chatflows");
    await expect(page.getByRole("heading", { name: "Chatflows" })).toBeVisible({ timeout: 30_000 });
    await expect(page.getByRole("link", { name: "Lead capture" })).toBeVisible();
    await expect(page.getByText("Website help and WhatsApp auto-reply")).toBeVisible();
    expect.soft(await clippedContent(page)).toEqual([]);
    await shoot(page, `list-${size.name}`, size.width);

    // A new flow: empty canvas, the step library, the name asked before the first save.
    await page.setViewportSize(size);
    await page.goto("/dashboard/settings/chatflows/flow-builder");
    await expect(page.getByText("Start your flow")).toBeVisible({ timeout: 30_000 });
    await page.getByRole("button", { name: "Add step" }).first().click();
    await expect(page.getByRole("complementary", { name: "Add a step" })).toBeVisible();
    await page.getByRole("button", { name: "Send Message" }).click();
    await expect(page.getByText("Start your flow")).toBeHidden();
    await expect(page.getByText("Unsaved changes")).toBeVisible();
    await page.getByRole("button", { name: "Save draft" }).click();
    await expect(page.getByRole("dialog", { name: "Name your flow" })).toBeVisible();
    await page.keyboard.press("Escape");

    await page.setViewportSize(size);
    await page.goto("/dashboard/settings/chatflows/f1/flow-builder");
    await expect(page.getByText("Lead capture").first()).toBeVisible({ timeout: 30_000 });
    await page.waitForTimeout(800);
    await shoot(page, `editor-${size.name}`, size.width, false);

    if (size.name === "desktop") {
      await page.getByText("What can we help you with?").first().click();
      await expect(page.getByText("Body").first()).toBeVisible();
      await expect(page.getByText("Unsaved changes")).toBeHidden();
      await page.waitForTimeout(600);
      await shoot(page, `editor-settings-${size.name}`, size.width, false);
    }
  });
}
