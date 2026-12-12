import { expect, test, type Page } from "@playwright/test";
import { ACCOUNT, API, clippedContent, envelope, growToContent, stubApp } from "./support/app-stubs";

// WhatsApp campaigns (Figma N7): list, create (template variables + phone preview) and report,
// at desktop and phone, light + dark.

const BASE = `${API}/api/whatsapp/account/${ACCOUNT}/broadcast`;
const PAGE = `/dashboard/account/${ACCOUNT}/broadcast/whatsapp`;

const TEMPLATE = {
  id: "t1",
  name: "april_offer",
  language: "en",
  category: "MARKETING",
  status: "APPROVED",
  parameterFormat: "POSITIONAL",
  components: [
    { type: "HEADER", format: "IMAGE" },
    { type: "BODY", text: "Hi {{1}}, your April offer is ready. Explore new plans before {{2}}." },
    { type: "FOOTER", text: "Reply STOP to opt out" },
    { type: "BUTTONS", buttons: [{ type: "URL", text: "View plans", url: "https://kyra.test/p/{{1}}" }] },
  ],
  slots: [
    { key: "header:media", component: "header", kind: "media", name: "media", format: "IMAGE", label: "Header photo" },
    { key: "body:1", component: "body", kind: "text", name: "1", label: "Message {{1}}", example: "Asha" },
    { key: "body:2", component: "body", kind: "text", name: "2", label: "Message {{2}}", example: "30 April" },
    { key: "button:0", component: "button", kind: "url", name: "0", buttonIndex: 0, label: "Link ending for “View plans”", example: "https://kyra.test/p/april" },
  ],
};

const CAMPAIGN = {
  id: "c1",
  name: "April launch",
  templateId: "t1",
  templateName: "april_offer",
  templateLanguage: "en",
  status: "COMPLETED",
  audience: { mode: "all" },
  variables: [],
  excludeOptedOut: true,
  audienceCount: 1300,
  eligibleCount: 1248,
  excludedCount: 52,
  totalRecipients: 1248,
  sentCount: 1195,
  deliveredCount: 1100,
  readCount: 780,
  repliedCount: 120,
  failedCount: 53,
  optedOutCount: 4,
  createdAt: "2026-04-27T10:00:00.000Z",
  completedAt: "2026-04-28T10:00:00.000Z",
};

async function stub(page: Page) {
  await stubApp(page);
  await page.route(`${API}/api/subscription`, (route) =>
    route.fulfill({
      json: envelope({ doc: { isExpired: false, isActive: true, features: { WHATSAPP_MESSAGING: true }, limits: {}, usage: {}, plan: { name: "Pro" }, trial: { daysRemaining: 0 }, expirationPrompt: { shouldShow: false } } }),
    }),
  );
  await page.route(`${BASE}/templates`, (route) => route.fulfill({ json: envelope({ docs: [TEMPLATE] }) }));
  await page.route(`${BASE}/context`, (route) =>
    route.fulfill({ json: envelope({ doc: { isConnected: true, verifiedName: "Studio North", displayPhoneNumber: "+91 80000 00000", messagingLimitLabel: "Tier 1K (1000/24 Hours)", remainingQuota: 1000, qualityRating: "GREEN" } }) }),
  );
  await page.route(`${BASE}/audiences/options`, (route) =>
    route.fulfill({ json: envelope({ doc: { withPhone: 2350, optedOut: 12, sources: [{ value: "website", count: 900 }, { value: "whatsapp", count: 800 }, { value: "import", count: 650 }], tags: [{ value: "growth-prospects", count: 420 }, { value: "vip", count: 40 }] } }) }),
  );
  await page.route(`${BASE}/audiences/preview`, (route) =>
    route.fulfill({ json: envelope({ doc: { audience: 2350, unique: 2350, eligible: 940, excluded: 12, cost: { rate: 0.78, currency: "INR", recipients: 940, total: 733.2 } } }) }),
  );
  await page.route(`${BASE}/campaigns?**`, (route) =>
    route.fulfill({
      json: envelope({
        docs: [CAMPAIGN, { ...CAMPAIGN, id: "c2", name: "Diwali early access", status: "SCHEDULED", sentCount: 0, deliveredCount: 0, readCount: 0, repliedCount: 0, scheduledAt: "2026-12-20T05:30:00.000Z", completedAt: undefined }, { ...CAMPAIGN, id: "c3", name: "Win-back · didn't read", status: "DRAFT", sentCount: 0, deliveredCount: 0, readCount: 0, repliedCount: 0, completedAt: undefined, startedAt: undefined }],
        counts: { COMPLETED: 1, SCHEDULED: 1, DRAFT: 1 },
        pagination: { totalDocs: 3, totalPages: 1 },
      }),
    }),
  );
  await page.route(`${BASE}/campaigns/c1/analytics`, (route) =>
    route.fulfill({
      json: envelope({
        doc: {
          campaign: CAMPAIGN,
          byStatus: [],
          funnel: { sent: 1248, delivered: 1100, read: 780, replied: 120 },
          failureReasons: [
            { group: "invalid_number", label: "Not on WhatsApp", hint: "The number isn't on WhatsApp, is wrong, or the customer's app is too old.", retryable: false, count: 24 },
            { group: "opted_out", label: "Stopped marketing messages", hint: "The customer turned off marketing messages from you, or replied STOP.", retryable: false, count: 18 },
            { group: "rate_limit", label: "Temporary failure", hint: "WhatsApp was busy or limiting requests. Retrying usually works.", retryable: true, count: 11 },
          ],
          segments: { unread: 320, failed: 11, no_reply: 660 },
          cost: { rate: 0.78, currency: "INR", recipients: 1195, total: 932.1 },
        },
      }),
    }),
  );
  await page.route(`${BASE}/campaigns/c1/recipients?**`, (route) =>
    route.fulfill({
      json: envelope({
        docs: [
          { id: "r1", name: "Ananya Rao", phone: "919812345670", status: "READ", repliedAt: "2026-04-28T11:00:00.000Z", readAt: "2026-04-28T10:20:00.000Z", createdAt: "2026-04-28T10:00:00.000Z" },
          { id: "r2", name: "Rohit Menon", phone: "919812345671", status: "DELIVERED", deliveredAt: "2026-04-28T10:05:00.000Z", createdAt: "2026-04-28T10:00:00.000Z" },
          { id: "r3", name: "Meera Iyer", phone: "919812345672", status: "READ", readAt: "2026-04-28T10:30:00.000Z", createdAt: "2026-04-28T10:00:00.000Z" },
          { id: "r4", name: "Arjun Patel", phone: "919812345673", status: "FAILED", error: "WhatsApp couldn't deliver this message.", reason: { group: "invalid_number", label: "Not on WhatsApp", retryable: false }, failedAt: "2026-04-28T10:01:00.000Z", createdAt: "2026-04-28T10:00:00.000Z" },
        ],
        pagination: { totalDocs: 4, totalPages: 1 },
      }),
    }),
  );
}

async function shoot(page: Page, name: string, width: number) {
  await growToContent(page, width);
  await page.screenshot({ path: `test-results/wa-campaigns-${name}.png` });
  await page.evaluate(() => document.documentElement.classList.add("dark"));
  await page.waitForTimeout(500);
  await page.screenshot({ path: `test-results/wa-campaigns-${name}-dark.png` });
  await page.evaluate(() => document.documentElement.classList.remove("dark"));
}

for (const size of [
  { name: "desktop", width: 1440, height: 900 },
  { name: "phone", width: 390, height: 844 },
]) {
  test(`WhatsApp campaigns list, create and report (${size.name})`, async ({ page }) => {
    await page.setViewportSize(size);
    await stub(page);

    await page.goto(`${PAGE}/campaigns`);
    await expect(page.getByRole("heading", { name: "Campaigns" })).toBeVisible({ timeout: 30_000 });
    await expect(page.getByText("April launch").filter({ visible: true }).first()).toBeVisible();
    expect.soft(await clippedContent(page)).toEqual([]);
    await shoot(page, `list-${size.name}`, size.width);

    await page.setViewportSize(size);
    await page.goto(`${PAGE}/campaigns/create`);
    await expect(page.getByText("Studio North").first()).toBeVisible({ timeout: 30_000 });
    await page.getByRole("combobox", { name: /Template/ }).click();
    await page.getByRole("option", { name: /april offer/i }).click();
    await page.getByLabel("Header photo link").fill("https://images.unsplash.com/photo-1.jpg");
    await page.getByRole("radio", { name: /By source or tag/ }).click();
    await page.getByRole("button", { name: /Website/ }).click();
    await expect(page.getByLabel("Message preview").getByText("Asha")).toBeVisible();
    expect.soft(await clippedContent(page)).toEqual([]);
    await shoot(page, `create-${size.name}`, size.width);

    await page.setViewportSize(size);
    await page.goto(`${PAGE}/campaigns/c1`);
    await expect(page.getByText("messages sent")).toBeVisible({ timeout: 30_000 });
    await expect(page.getByText("Arjun Patel")).toBeVisible();
    expect.soft(await clippedContent(page)).toEqual([]);
    await shoot(page, `report-${size.name}`, size.width);
  });
}
