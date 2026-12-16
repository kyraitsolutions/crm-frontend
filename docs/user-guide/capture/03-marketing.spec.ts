import { expect, test } from "@playwright/test";

import { ACCOUNT, API, envelope, prepare } from "./demo-data";
import { shot } from "./shot";
import * as wa from "./stubs/whatsapp-campaigns";
import * as emailTpl from "./stubs/email-templates";
import * as compose from "./stubs/email-compose";

const inAccount = (p = "") => `/dashboard/account/${ACCOUNT}${p}`;

test.beforeEach(async ({ page }) => prepare(page));

/* ------------------------------------------------------------ WhatsApp marketing */

test("whatsapp marketing", async ({ page }) => {
  await wa.stub(page);
  await wa.stubInsights(page);
  await page.goto(wa.PAGE);
  await expect(page.getByRole("heading", { name: "Overview" })).toBeVisible({ timeout: 30_000 });
  await shot(page, "wa-overview", {
    marks: [
      { target: page.getByRole("radiogroup").first(), label: "Period" },
      { target: page.getByRole("button", { name: /Download PDF/ }), label: "Download PDF report" },
    ],
  });

  await page.goto(`${wa.PAGE}/campaigns`);
  await expect(page.getByRole("heading", { name: "Campaigns" })).toBeVisible({ timeout: 30_000 });
  await shot(page, "wa-campaigns");

  await page.goto(`${wa.PAGE}/campaigns/create`);
  await page.waitForTimeout(2500);
  await shot(page, "wa-campaign-create");
  await page.getByRole("button", { name: /Website/ }).click({ timeout: 3000 }).catch(() => {});
  await page.mouse.move(900, 600);
  await page.mouse.wheel(0, 700);
  await shot(page, "wa-campaign-create-2");

  await page.goto(`${wa.PAGE}/campaigns/c1`);
  await page.waitForTimeout(2500);
  await shot(page, "wa-campaign-report");

  await page.goto(inAccount("/broadcast/templates"));
  await expect(page.getByRole("heading", { name: "Templates" })).toBeVisible({ timeout: 30_000 });
  await shot(page, "wa-templates");
});

/* ------------------------------------------------------------ Email marketing */

async function stubEmailOverview(page: import("@playwright/test").Page) {
  const base = `${API}/api/email-marketing/${ACCOUNT}`;
  const totals = { sent: 2400, delivered: 2330, opened: 1010, clicked: 190, bounced: 48, unsubscribed: 9, complained: 1 };
  const kpi = (value: number, change: number | null) => ({ value, change });
  await page.route(`${base}/overview**`, (route) =>
    route.fulfill({
      json: envelope({
        doc: {
          range: "30d",
          from: new Date(Date.now() - 30 * 864e5).toISOString(),
          to: new Date().toISOString(),
          totals,
          kpis: { sent: kpi(2400, 12), deliveredRate: kpi(97.1, 0.4), openRate: kpi(43.3, 2.1), clickRate: kpi(8.2, -0.3), bounceRate: kpi(2.1, -0.2), unsubscribeRate: kpi(0.4, 0), complaintRate: kpi(0.04, null) },
          funnel: [
            { key: "sent", label: "Sent", value: 2400 },
            { key: "delivered", label: "Delivered", value: 2330 },
            { key: "opened", label: "Opened", value: 1010 },
            { key: "clicked", label: "Clicked", value: 190 },
          ],
          deliverability: { score: 92, previous: 89, deliveredRate: 97.1, bounceRate: 2.1, complaintRate: 0.04 },
          series: Array.from({ length: 30 }, (_, i) => ({ day: new Date(Date.now() - (29 - i) * 864e5).toISOString(), sent: i % 7 === 2 ? 800 : 0, opened: i % 7 === 2 ? 330 : 12, clicked: i % 7 === 2 ? 60 : 2 })),
          top: [
            { id: "c1", name: "Diwali sale", status: "COMPLETED", audience: 2400, sent: 2400, opens: 1010, clicks: 190, openRate: 43.3, clickRate: 8.2, sentAt: new Date(Date.now() - 5 * 864e5).toISOString() },
          ],
          counts: { campaigns: 4, drafts: 1, scheduled: 1 },
        },
      }),
    }),
  );
  await page.route(`${base}/campaigns/c1/report`, (route) =>
    route.fulfill({
      json: envelope({
        doc: {
          campaign: { id: "c1", name: "Diwali sale", subject: "20% off this Diwali", status: "COMPLETED", startedAt: new Date(Date.now() - 5 * 864e5).toISOString(), totalRecipients: 2400, fromName: "Northstar", fromEmail: "hello@northstar.example" },
          totals,
          rates: { deliveredRate: 97.1, openRate: 43.3, clickRate: 8.2, bounceRate: 2.1, unsubscribeRate: 0.4, complaintRate: 0.04 },
          timeline: { unit: "hour", points: Array.from({ length: 24 }, (_, i) => ({ at: new Date(Date.now() - (24 - i) * 36e5).toISOString(), opens: Math.max(0, 120 - i * 5), clicks: Math.max(0, 20 - i) })) },
          links: [{ url: "https://northstar.example/sale", clicks: 160, people: 140 }],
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
}

test("email marketing", async ({ page }) => {
  await emailTpl.stub(page);
  await stubEmailOverview(page);

  await page.goto(inAccount("/email-marketing"));
  await expect(page.getByRole("heading", { name: "Email overview" })).toBeVisible({ timeout: 30_000 });
  await shot(page, "email-overview");

  await page.goto(inAccount("/email-marketing/campaigns/c1"));
  await expect(page.getByRole("heading", { name: "Diwali sale" })).toBeVisible({ timeout: 30_000 });
  await shot(page, "email-campaign-report");

  await page.goto(inAccount("/email-marketing/campaigns/create"));
  await page.waitForTimeout(2500);
  await shot(page, "email-campaign-create");

  await page.goto(inAccount("/email-marketing/groups"));
  await page.waitForTimeout(2500);
  await shot(page, "email-groups");

  await page.goto(inAccount("/email-marketing/templates"));
  await expect(page.getByRole("heading", { name: "Templates" })).toBeVisible({ timeout: 30_000 });
  await shot(page, "email-templates");

  await page.goto(inAccount("/email-marketing/signatures"));
  await page.waitForTimeout(2500);
  await shot(page, "email-signatures");
});

test("email compose", async ({ page }) => {
  await compose.setup(page, "light");
  await page.goto(inAccount("/leads/l1/lead-details"));
  await expect(page.getByRole("heading", { level: 1, name: compose.lead.name })).toBeVisible({ timeout: 30_000 });
  await page.getByRole("button", { name: /^Email$/ }).locator("visible=true").first().click();
  const win = page.getByRole("dialog", { name: `Email to ${compose.lead.name}` });
  await expect(win).toBeVisible();
  await win.getByLabel("Subject").fill("Your quote for the annual plan");
  await win.locator(".ql-editor").click();
  await page.keyboard.type("Hi, as promised here is the quote for forty seats with the longer onboarding window.");
  await page.route(`${API}/api/email/${ACCOUNT}/attachments`, (route) =>
    route.fulfill({ json: envelope({ doc: { uploadUrl: "https://uploads.example/put", key: `email-attachments/${ACCOUNT}/x/Quote.pdf`, contentType: "application/pdf", name: "Quote.pdf", size: 182_000 } }) }),
  );
  await page.route("https://uploads.example/**", (route) => route.fulfill({ status: 200, body: "" }));
  const [chooser] = await Promise.all([page.waitForEvent("filechooser"), win.getByRole("button", { name: /Attach files/ }).click()]);
  await chooser.setFiles({ name: "Quote.pdf", mimeType: "application/pdf", buffer: Buffer.alloc(182_000) });
  await expect(win.getByText("178 KB", { exact: true })).toBeVisible();
  await shot(page, "email-compose", {
    marks: [
      { target: win.getByLabel("Subject"), label: "Subject" },
      { target: win.getByRole("button", { name: /Attach files/ }), label: "Attach files from your computer" },
      { target: win.getByRole("button", { name: "Write with AI", exact: true }), label: "Write with AI" },
      { target: win.getByRole("button", { name: "Insert template" }), label: "Insert a template" },
      { target: win.getByRole("button", { name: /^Send$/ }), label: "Send (or schedule)" },
    ],
  });
});
