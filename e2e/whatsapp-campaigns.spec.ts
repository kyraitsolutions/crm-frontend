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

// ── Overview (insights + PDF) and Templates ─────────────────────────────────
const DAYS = Array.from({ length: 30 }, (_, i) => {
  const d = new Date(Date.UTC(2026, 10, 13 + i));
  const sent = i % 7 === 5 ? 0 : 120 + ((i * 37) % 90);
  return { day: d.toISOString().slice(0, 10), sent, delivered: Math.round(sent * 0.93), read: Math.round(sent * 0.66), replied: Math.round(sent * 0.11), failed: Math.round(sent * 0.04) };
});
const sum = (k: "sent" | "delivered" | "read" | "replied" | "failed") => DAYS.reduce((n, d) => n + d[k], 0);
const INSIGHTS = {
  range: { key: "30d", days: 30, from: "2026-11-13T00:00:00.000Z", to: "2026-12-12T23:59:59.000Z", timeZone: "Asia/Kolkata" },
  totals: { queued: sum("sent") + sum("failed"), sent: sum("sent"), delivered: sum("delivered"), read: sum("read"), replied: sum("replied"), failed: sum("failed"), optedOut: 14, campaigns: 6 },
  rates: { deliveredRate: 93, readRate: 71, replyRate: 11.8, failRate: 3.8, optOutRate: 0.4 },
  kpis: { sent: { value: sum("sent"), change: 18.4 }, deliveredRate: { value: 93, change: 1.2 }, readRate: { value: 71, change: -2.1 }, replyRate: { value: 11.8, change: 0.9 }, failRate: { value: 3.8, change: -0.6 }, optOutRate: { value: 0.4, change: 0.1 } },
  funnel: { sent: sum("sent"), delivered: sum("delivered"), read: sum("read"), replied: sum("replied") },
  daily: DAYS,
  engagement: {
    readsByHour: Array.from({ length: 24 }, (_, h) => Math.round(20 + 140 * Math.exp(-((h - 19) ** 2) / 8) + 60 * Math.exp(-((h - 10) ** 2) / 6))),
    repliesByHour: Array.from({ length: 24 }, (_, h) => Math.round(3 + 25 * Math.exp(-((h - 20) ** 2) / 6))),
    readsByWeekday: [410, 380, 395, 420, 520, 610, 480],
    bestHour: 19,
    bestWeekday: 5,
  },
  timing: { avgReadMinutes: 38, avgReplyMinutes: 124, readWithinHourRate: 62.4 },
  failureReasons: [
    { group: "invalid_number", label: "Not on WhatsApp", hint: "The number isn't on WhatsApp, is wrong, or the customer's app is too old.", retryable: false, count: 96 },
    { group: "opted_out", label: "Stopped marketing messages", hint: "The customer turned off marketing messages from you.", retryable: false, count: 41 },
    { group: "rate_limit", label: "Temporary failure", hint: "WhatsApp was busy. Retrying usually works.", retryable: true, count: 22 },
  ],
  topCampaigns: [
    { id: "c1", name: "April launch", status: "COMPLETED", templateName: "april_offer", sentAt: "2026-12-02T05:30:00.000Z", sent: 1195, delivered: 1100, read: 780, replied: 120, failed: 53, deliveredRate: 92, readRate: 70.9, replyRate: 10.9 },
    { id: "c4", name: "Diwali early access", status: "COMPLETED", templateName: "diwali_offer", sentAt: "2026-11-20T05:30:00.000Z", sent: 1840, delivered: 1760, read: 1390, replied: 260, failed: 31, deliveredRate: 95.7, readRate: 79, replyRate: 14.8 },
    { id: "c5", name: "Win-back · didn't read", status: "COMPLETED", templateName: "winback", sentAt: "2026-11-28T05:30:00.000Z", sent: 640, delivered: 590, read: 300, replied: 41, failed: 22, deliveredRate: 92.2, readRate: 50.8, replyRate: 6.9 },
  ],
  templates: [
    { name: "diwali_offer", campaigns: 2, sent: 1840, deliveredRate: 95.7, readRate: 79, replyRate: 14.8 },
    { name: "april_offer", campaigns: 3, sent: 1195, deliveredRate: 92, readRate: 70.9, replyRate: 10.9 },
    { name: "winback", campaigns: 1, sent: 640, deliveredRate: 92.2, readRate: 50.8, replyRate: 6.9 },
  ],
  active: [{ id: "c2", name: "December newsletter", status: "SENDING", templateName: "april_offer", total: 2400, done: 1530 }],
  cost: { rate: 0.78, currency: "INR", delivered: sum("delivered"), total: Math.round(sum("delivered") * 0.78 * 100) / 100 },
  generatedAt: "2026-12-12T08:00:00.000Z",
};

const ALL_TEMPLATES = [
  { ...TEMPLATE, id: "t1", isFavourite: true, createdAt: "2026-10-01T00:00:00.000Z" },
  { ...TEMPLATE, id: "t4", name: "diwali_offer", isFavourite: false, createdAt: "2026-09-21T00:00:00.000Z", components: [{ type: "BODY", text: "Diwali sale: 30% off for {{1}}!" }] },
  { ...TEMPLATE, id: "t2", name: "order_update", category: "UTILITY", language: "en_US", isFavourite: false, createdAt: "2026-08-02T00:00:00.000Z", components: [{ type: "BODY", text: "Your order {{1}} is on its way." }] },
  { ...TEMPLATE, id: "t3", name: "winter_promo", status: "REJECTED", rejectedReason: "INVALID_FORMAT", language: "hi", isFavourite: false, createdAt: "2026-11-03T00:00:00.000Z", components: [{ type: "BODY", text: "Winter deals are here." }] },
  { ...TEMPLATE, id: "t5", name: "new_year_teaser", status: "PENDING", isFavourite: false, createdAt: "2026-12-10T00:00:00.000Z", components: [{ type: "BODY", text: "Something new is coming." }] },
];
const PERFORMANCE = [
  { templateId: "t1", name: "april_offer", campaigns: 3, sent: 1195, delivered: 1100, read: 780, replied: 120, failed: 53, lastUsedAt: "2026-12-02T05:30:00.000Z", deliveredRate: 92, readRate: 70.9, replyRate: 10.9, failRate: 4.2, optOutRate: 0.3 },
  { templateId: "t4", name: "diwali_offer", campaigns: 2, sent: 1840, delivered: 1760, read: 1390, replied: 260, failed: 31, lastUsedAt: "2026-11-20T05:30:00.000Z", deliveredRate: 95.7, readRate: 79, replyRate: 14.8, failRate: 1.7, optOutRate: 0.2 },
];

async function stubInsights(page: Page) {
  await page.route(`${BASE}/insights?**`, (route) => route.fulfill({ json: envelope({ doc: INSIGHTS }) }));
  await page.route(`${BASE}/templates/performance`, (route) => route.fulfill({ json: envelope({ docs: PERFORMANCE }) }));
  await page.route(`${API}/api/whatsapp/account/${ACCOUNT}/templates**`, (route) =>
    route.fulfill({ json: envelope({ docs: ALL_TEMPLATES, pagination: { totalDocs: 5, totalPages: 1 }, counts: { all: 5, draft: 0, pending: 1, approved: 3, actionRequired: 1 } }) }),
  );
}

for (const size of [
  { name: "desktop", width: 1440, height: 900 },
  { name: "phone", width: 390, height: 844 },
]) {
  test(`WhatsApp marketing overview and templates (${size.name})`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize(size);
    await stub(page);
    await stubInsights(page);

    await page.goto(PAGE);
    await expect(page.getByRole("heading", { name: "Overview" })).toBeVisible({ timeout: 30_000 });
    await expect(page.getByText("Diwali early access").first()).toBeVisible();
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: /Download PDF/ }).click();
    expect((await download).suggestedFilename()).toMatch(/\.pdf$/);
    expect.soft(await clippedContent(page)).toEqual([]);
    await shoot(page, `overview-${size.name}`, size.width);

    await page.setViewportSize(size);
    await page.goto(`/dashboard/account/${ACCOUNT}/broadcast/templates`);
    await expect(page.getByRole("heading", { name: "Templates" })).toBeVisible({ timeout: 30_000 });
    await expect(page.getByText("diwali_offer").filter({ visible: true }).first()).toBeVisible();
    expect.soft(await clippedContent(page)).toEqual([]);
    await shoot(page, `templates-${size.name}`, size.width);

    await page.setViewportSize(size);
    await page.getByRole("button", { name: "Preview april_offer" }).filter({ visible: true }).first().click();
    await expect(page.getByText("Campaign results")).toBeVisible();
    await page.waitForTimeout(600);
    await page.screenshot({ path: `test-results/wa-campaigns-template-sheet-${size.name}.png` });
    await page.getByRole("link", { name: /Use in a campaign/ }).click();
    await expect(page).toHaveURL(/campaigns\/create\?template=t1/);
    await expect(page.getByLabel("Message preview").getByText("Asha")).toBeVisible({ timeout: 30_000 });
  });
}
