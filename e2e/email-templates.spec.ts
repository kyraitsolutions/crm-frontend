import { expect, test, type Page } from "@playwright/test";
import { ACCOUNT, API, clippedContent, envelope, growToContent, stubApp } from "./support/app-stubs";

// Email marketing › Templates: key numbers, category tabs, results per template, preview sheet,
// delete dialog. Light + dark, desktop + phone.

const html = (title: string, colour: string) =>
  `<div style="font-family:Arial;padding:24px"><h1 style="color:${colour};margin:0 0 12px">${title}</h1><p>Hi {{firstName}}, here is something for you.</p><p><a href="#" style="background:${colour};color:#fff;padding:10px 16px;border-radius:6px;text-decoration:none">Shop now</a></p></div>`;

const stats = (campaigns: number, sent: number, opened: number, clicked: number) => ({
  campaigns,
  sent,
  delivered: Math.round(sent * 0.97),
  opened,
  clicked,
  bounced: Math.round(sent * 0.02),
  unsubscribed: Math.round(sent * 0.004),
  openRate: sent ? Math.round((opened / Math.round(sent * 0.97)) * 1000) / 10 : null,
  clickRate: sent ? Math.round((clicked / Math.round(sent * 0.97)) * 1000) / 10 : null,
});

const TEMPLATES = [
  {
    id: "t1",
    name: "Diwali offer",
    subject: "20% off this Diwali, {{firstName}}",
    category: "offer",
    status: "active",
    html: html("Diwali sale", "#e11d48"),
    updatedAt: "2026-12-10T10:00:00.000Z",
    lastUsedAt: "2026-12-08T10:00:00.000Z",
    stats: stats(3, 2400, 1010, 190),
    automations: [],
  },
  {
    id: "t2",
    name: "Welcome to Studio North",
    subject: "Welcome aboard",
    category: "welcome",
    status: "active",
    html: html("Welcome!", "#0ea5e9"),
    updatedAt: "2026-12-05T10:00:00.000Z",
    lastUsedAt: "2026-12-11T09:00:00.000Z",
    stats: stats(1, 640, 330, 61),
    automations: [{ id: "a1", name: "New lead welcome", status: "active" }],
  },
  {
    id: "t3",
    name: "December newsletter",
    subject: "What's new this month",
    category: "newsletter",
    status: "draft",
    html: html("December news", "#7c3aed"),
    updatedAt: "2026-12-11T15:00:00.000Z",
    lastUsedAt: null,
    stats: stats(0, 0, 0, 0),
    automations: [],
  },
];

async function stub(page: Page) {
  await stubApp(page);
  await page.route(`${API}/api/subscription`, (route) =>
    route.fulfill({
      json: envelope({
        doc: { isExpired: false, isActive: true, features: { EMAIL_MARKETING: true }, limits: {}, usage: {}, plan: { name: "Pro" }, trial: { daysRemaining: 0 }, expirationPrompt: { shouldShow: false } },
      }),
    }),
  );
  await page.route(`${API}/api/email-marketing/${ACCOUNT}/templates`, (route) => route.fulfill({ json: envelope({ docs: TEMPLATES }) }));
}

async function shoot(page: Page, name: string, width: number, grow = true) {
  if (grow) await growToContent(page, width);
  await page.screenshot({ path: `test-results/email-templates-${name}.png` });
  await page.evaluate(() => document.documentElement.classList.add("dark"));
  await page.waitForTimeout(500);
  await page.screenshot({ path: `test-results/email-templates-${name}-dark.png` });
  await page.evaluate(() => document.documentElement.classList.remove("dark"));
}

for (const size of [
  { name: "desktop", width: 1440, height: 900 },
  { name: "phone", width: 390, height: 844 },
]) {
  test(`Email templates (${size.name})`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize(size);
    await stub(page);

    await page.goto(`/dashboard/account/${ACCOUNT}/email-marketing/templates`);
    await expect(page.getByRole("heading", { name: "Templates" })).toBeVisible({ timeout: 30_000 });
    await expect(page.getByText("Diwali offer")).toBeVisible();
    const numbers = page.getByRole("region", { name: "Key numbers" });
    await expect(numbers).toContainText("3,040");
    await expect(page.getByText("Used in 1 campaign and 1 automation")).toBeVisible();
    await expect(page.getByText("Not used yet")).toBeVisible();
    expect.soft(await clippedContent(page)).toEqual([]);
    await page.waitForTimeout(600);
    await shoot(page, `list-${size.name}`, size.width);
    await page.setViewportSize(size);

    if (size.name === "desktop") {
      const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download PDF" }).click()]);
      expect(download.suggestedFilename()).toMatch(/^email-templates-\d{4}-\d{2}-\d{2}\.pdf$/);
      const path = await download.path();
      expect(path).toBeTruthy();
    }

    // Category tab filters the list.
    const tabs = page.getByRole("tablist", { name: "Category" });
    await tabs.getByRole("tab", { name: /Welcome/ }).click();
    await expect(page.getByText("Diwali offer")).toBeHidden();
    await expect(page.getByText("Welcome to Studio North").first()).toBeVisible();
    await tabs.getByRole("tab", { name: /All/ }).click();

    // Preview sheet with results.
    await page.getByRole("button", { name: "Preview Welcome to Studio North" }).click();
    const sheet = page.getByRole("dialog");
    await expect(sheet.getByText("Used in automations")).toBeVisible();
    await expect(sheet.getByText("New lead welcome")).toBeVisible();
    await expect(sheet.getByRole("link", { name: "Use in a campaign" })).toBeVisible();
    await page.waitForTimeout(700);
    await shoot(page, `sheet-${size.name}`, size.width, false);
    await sheet.getByRole("button", { name: "Close preview" }).click();

    // Delete asks first and explains what keeps working.
    await page.getByRole("button", { name: "Actions for Welcome to Studio North" }).click();
    await page.getByRole("menuitem", { name: "Delete" }).click();
    const confirm = page.getByRole("dialog", { name: /Delete “Welcome to Studio North”/ });
    await expect(confirm).toContainText("They keep their own copy");
    await confirm.getByRole("button", { name: "Cancel" }).click();
  });
}

// "Download PDF" on the email overview and on a campaign report.
test("Email overview and campaign PDF reports", async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await stub(page);
  const base = `${API}/api/email-marketing/${ACCOUNT}`;
  await page.route(`${base}/**`, (route) => route.fulfill({ json: envelope({ docs: [], doc: {}, pagination: { totalDocs: 0, totalPages: 0 } }) }));
  const totals = { sent: 2400, delivered: 2330, opened: 1010, clicked: 190, bounced: 48, unsubscribed: 9, complained: 1 };
  const kpi = (value: number, change: number | null) => ({ value, change });
  await page.route(`${base}/overview**`, (route) =>
    route.fulfill({
      json: envelope({
        doc: {
          range: "30d",
          from: "2026-11-12T00:00:00.000Z",
          to: "2026-12-12T00:00:00.000Z",
          totals,
          kpis: { sent: kpi(2400, 12), deliveredRate: kpi(97.1, 0.4), openRate: kpi(43.3, 2.1), clickRate: kpi(8.2, -0.3), bounceRate: kpi(2.1, -0.2), unsubscribeRate: kpi(0.4, 0), complaintRate: kpi(0.04, null) },
          funnel: [
            { key: "sent", label: "Sent", value: 2400 },
            { key: "delivered", label: "Delivered", value: 2330 },
            { key: "opened", label: "Opened", value: 1010 },
            { key: "clicked", label: "Clicked", value: 190 },
          ],
          deliverability: { score: 92, previous: 89, deliveredRate: 97.1, bounceRate: 2.1, complaintRate: 0.04 },
          series: Array.from({ length: 30 }, (_, i) => ({ day: new Date(Date.UTC(2026, 10, 13 + i)).toISOString(), sent: i % 7 === 2 ? 800 : 0, opened: i % 7 === 2 ? 330 : 12, clicked: i % 7 === 2 ? 60 : 2 })),
          top: [{ id: "c1", name: "Diwali sale", status: "COMPLETED", audience: 2400, sent: 2400, opens: 1010, clicks: 190, openRate: 43.3, clickRate: 8.2, sentAt: "2026-12-08T10:00:00.000Z" }],
          counts: { campaigns: 4, drafts: 1, scheduled: 1 },
        },
      }),
    }),
  );
  await page.route(`${base}/campaigns/c1/report`, (route) =>
    route.fulfill({
      json: envelope({
        doc: {
          campaign: { id: "c1", name: "Diwali sale", subject: "20% off this Diwali", status: "COMPLETED", startedAt: "2026-12-08T10:00:00.000Z", totalRecipients: 2400, fromName: "Studio North", fromEmail: "hello@studionorth.example" },
          totals,
          rates: { deliveredRate: 97.1, openRate: 43.3, clickRate: 8.2, bounceRate: 2.1, unsubscribeRate: 0.4, complaintRate: 0.04 },
          timeline: { unit: "hour", points: Array.from({ length: 24 }, (_, i) => ({ at: new Date(Date.UTC(2026, 11, 8, i)).toISOString(), opens: Math.max(0, 120 - i * 5), clicks: Math.max(0, 20 - i) })) },
          links: [{ url: "https://studionorth.example/sale", clicks: 160, people: 140 }],
          devices: [
            { label: "Mobile", count: 640, percent: 63.4 },
            { label: "Desktop", count: 370, percent: 36.6 },
          ],
          clients: [{ label: "Gmail", count: 700, percent: 69.3 }],
          bounces: { hard: 30, soft: 18, reasons: [{ label: "Mailbox doesn't exist", smtp: "550 5.1.1", kind: "hard", count: 30 }], domains: [{ domain: "example.com", count: 12 }] },
        },
      }),
    }),
  );

  await page.goto(`/dashboard/account/${ACCOUNT}/email-marketing`);
  await expect(page.getByRole("heading", { name: "Email overview" })).toBeVisible({ timeout: 30_000 });
  const [overviewPdf] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download PDF" }).click()]);
  expect(overviewPdf.suggestedFilename()).toMatch(/^email-marketing-30d-.*\.pdf$/);

  await page.goto(`/dashboard/account/${ACCOUNT}/email-marketing/campaigns/c1`);
  await expect(page.getByRole("heading", { name: "Diwali sale" })).toBeVisible({ timeout: 30_000 });
  const [campaignPdf] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download PDF" }).click()]);
  expect(campaignPdf.suggestedFilename()).toMatch(/^email-campaign-diwali-sale-.*\.pdf$/);
  await campaignPdf.saveAs("test-results/email-campaign-report.pdf");
  await overviewPdf.saveAs("test-results/email-overview-report.pdf");
});
