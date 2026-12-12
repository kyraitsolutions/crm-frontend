import { expect, test, type Page } from "@playwright/test";
import { ACCOUNT, API, clippedContent, envelope, growToContent, stubApp } from "./support/app-stubs";

// Chatbots: list and builder (settings + live preview + install code), desktop and phone, light + dark.

const PAGE = `/dashboard/account/${ACCOUNT}/chatbot`;

const BOT = {
  id: "b1",
  name: "Website help",
  description: "Answers delivery and pricing questions, takes phone numbers for the sales team.",
  status: true,
  flowId: "f1",
  createdAt: "2026-11-02T10:00:00.000Z",
  theme: { backgroundColor: "#E11D48", userMessageColor: "#FFFFFF", messageColor: "#1F2937", typeface: "Inter", fontSize: 14, avatarUrl: "", showAvatar: true, showLauncher: true, launcherLabel: "Need help? Chat with us", widgetPosition: "bottom-right", roundedCorners: true, showTimestamps: true },
  config: { showBranding: true, enableBrandLabel: false, brandLabelText: "", autoOpenAfterSeconds: 5, showTypingIndicator: true, enableRantingAndFeedback: true, ratingAndFeedback: { rating: 5, feedback: "" } },
  conversation: { showWelcomeMessage: true, welcomeMessage: "Hi there! How can we help you today?" },
};

async function stub(page: Page) {
  await stubApp(page);
  await page.route(`${API}/api/subscription`, (route) =>
    route.fulfill({
      json: envelope({ doc: { isExpired: false, isActive: true, features: { CHATBOTS: true }, limits: {}, usage: {}, plan: { name: "Pro" }, trial: { daysRemaining: 0 }, expirationPrompt: { shouldShow: false } } }),
    }),
  );
  await page.route(`${API}/api/chatflow/${ACCOUNT}`, (route) =>
    route.fulfill({ json: envelope({ docs: [{ id: "f1", name: "Lead capture", status: "published" }, { id: "f2", name: "Pricing questions", status: "draft" }] }) }),
  );
  await page.route(`${API}/api/account/${ACCOUNT}/chatbots**`, (route) =>
    route.fulfill({
      json: envelope({
        docs: [
          BOT,
          { ...BOT, id: "b2", name: "Support after hours", description: "Collects questions at night and hands them to the team in the morning.", status: false, flowId: "f2" },
          { ...BOT, id: "b3", name: "Pricing", description: "", status: true, flowId: null },
        ],
        counts: { total: 3, active: 2 },
        pagination: { totalDocs: 3, totalPages: 1 },
      }),
    }),
  );
  await page.route(`${API}/api/account/${ACCOUNT}/chatbot/b1`, (route) => route.fulfill({ json: envelope({ docs: BOT }) }));
}

async function shoot(page: Page, name: string, width: number) {
  await growToContent(page, width);
  await page.screenshot({ path: `test-results/chatbots-${name}.png` });
  await page.evaluate(() => document.documentElement.classList.add("dark"));
  await page.waitForTimeout(500);
  await page.screenshot({ path: `test-results/chatbots-${name}-dark.png` });
  await page.evaluate(() => document.documentElement.classList.remove("dark"));
}

for (const size of [
  { name: "desktop", width: 1440, height: 900 },
  { name: "phone", width: 390, height: 844 },
]) {
  test(`Chatbots list and builder (${size.name})`, async ({ page }) => {
    await page.setViewportSize(size);
    await stub(page);

    await page.goto(PAGE);
    await expect(page.getByRole("heading", { name: "Chatbots" })).toBeVisible({ timeout: 30_000 });
    await expect(page.getByText("Support after hours")).toBeVisible();
    await expect(page.getByText("3 chatbots · 2 on")).toBeVisible();
    expect.soft(await clippedContent(page)).toEqual([]);
    await shoot(page, `list-${size.name}`, size.width);

    await page.setViewportSize(size);
    await page.goto(`${PAGE}/b1/builder`);
    await expect(page.getByRole("heading", { name: "Website help" })).toBeVisible({ timeout: 30_000 });
    await expect(page.getByRole("figure", { name: "Chatbot preview" }).getByText("Hi there! How can we help you today?")).toBeVisible();
    await expect(page.getByText("Add it to your website")).toBeVisible();
    expect.soft(await clippedContent(page)).toEqual([]);
    await shoot(page, `builder-${size.name}`, size.width);

    await page.setViewportSize(size);
    await page.goto(`${PAGE}/create`);
    await expect(page.getByRole("heading", { name: "New chatbot" })).toBeVisible({ timeout: 30_000 });
    await page.getByLabel("Name").fill("Sales assistant");
    await page.getByRole("radio", { name: "#0D9488" }).first().click();
    await expect(page.getByRole("figure", { name: "Chatbot preview" }).getByText("Sales assistant")).toBeVisible();
    expect.soft(await clippedContent(page)).toEqual([]);
    await shoot(page, `create-${size.name}`, size.width);
  });
}
