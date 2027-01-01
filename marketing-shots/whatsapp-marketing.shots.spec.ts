import { expect, test, type Page } from "@playwright/test";
import { ACCOUNT, API, envelope, stubApp } from "../e2e/support/app-stubs";
import { BROADCAST, stubCampaign, stubCampaignCreate, WA_TEMPLATE } from "./demo-data";
import { aspectOf, capture, focusClip, pageArea, PRODUCT, READABLE_WIDTH, spotlight } from "./shots-helpers";

// /product/whatsapp-marketing: hero + 4 steps, 1280 × 960 close-ups.

const A = aspectOf(PRODUCT);
const DIR = "products/whatsapp-marketing";
const BASE = `/dashboard/account/${ACCOUNT}/broadcast/whatsapp`;

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await stubApp(page);
});

async function openReport(page: Page) {
  await stubCampaign(page);
  await page.goto(`${BASE}/campaigns/c1`);
  await expect(page.getByText("messages sent")).toBeVisible({ timeout: 30_000 });
}

async function openCreate(page: Page, width = 1920) {
  // Wide and tall: the form's cards sit side by side and nothing needs scrolling.
  await page.setViewportSize({ width, height: 1700 });
  await stubCampaignCreate(page);
  await page.goto(`${BASE}/campaigns/create`);
  await expect(page.getByText("Sunrise Dental").first()).toBeVisible({ timeout: 30_000 });
  await page.getByRole("combobox", { name: /Template/ }).click();
  await page.getByRole("option", { name: /diwali offer/i }).click();
  await page.getByLabel("Header photo link").fill("https://images.unsplash.com/photo-1606811841689-23dfddce3e95?w=800");
  await page.getByRole("radio", { name: /By source or tag/ }).click();
  await page.getByRole("button", { name: /Website/ }).click();
  await page.getByRole("button", { name: /past-patients/ }).click().catch(() => undefined);
  await page.getByRole("textbox", { name: "Link ending for “Book now”" }).fill("diwali");
  await expect(page.getByRole("region", { name: "Phone preview" }).getByText("Asha").first()).toBeVisible();
  await page.waitForTimeout(600);
  await page.evaluate(() => document.querySelectorAll("*").forEach((el) => { if (el.scrollTop) el.scrollTop = 0; }));
  await page.waitForTimeout(300);
}

test("hero", async ({ page }) => {
  await page.setViewportSize({ width: 1000, height: 1000 });
  await openReport(page);
  // Funnel card with the campaign title: sent → delivered → read → replied.
  await capture(page, `${DIR}/hero.webp`, PRODUCT, async () =>
    focusClip(page, [page.getByRole("heading", { name: "Diwali offer 2026" }), page.getByText("Est. cost")], A, { pad: 24, grow: "end", maxWidth: READABLE_WIDTH + 40, within: await pageArea(page) }),
    { right: true, bottom: true, color: "#F9FAFB" },
  );
});

test("step-1 template", async ({ page }) => {
  await stubCampaign(page);
  const day = (d: number) => new Date(Date.now() - d * 86_400_000).toISOString();
  const templates = [
    { ...WA_TEMPLATE, isFavourite: true, createdAt: day(20) },
    { ...WA_TEMPLATE, id: "t2", name: "appointment_reminder", category: "UTILITY", isFavourite: false, createdAt: day(40), components: [{ type: "BODY", text: "Hi {{1}}, a reminder of your appointment on {{2}} at {{3}}." }] },
    { ...WA_TEMPLATE, id: "t3", name: "new_year_whitening", status: "PENDING", isFavourite: false, createdAt: day(2), components: [{ type: "BODY", text: "Start the year with a brighter smile ✨" }] },
    { ...WA_TEMPLATE, id: "t4", name: "feedback_request", category: "UTILITY", isFavourite: false, createdAt: day(60), components: [{ type: "BODY", text: "How was your visit, {{1}}? Reply 1–5." }] },
  ];
  await page.route(`${API}/api/whatsapp/account/${ACCOUNT}/templates**`, (route) =>
    route.fulfill({ json: envelope({ docs: templates, pagination: { totalDocs: 4, totalPages: 1 }, counts: { all: 4, draft: 0, pending: 1, approved: 3, actionRequired: 0 } }) }),
  );
  await page.route(`${BROADCAST}/templates/performance`, (route) =>
    route.fulfill({ json: envelope({ docs: [{ templateId: "t1", name: "diwali_offer", campaigns: 2, sent: 12480, delivered: 12230, read: 10110, replied: 1747, failed: 250, lastUsedAt: day(3), deliveredRate: 98, readRate: 81, replyRate: 14, failRate: 2, optOutRate: 0.1 }] }) }),
  );
  await page.setViewportSize({ width: 1100, height: 900 });
  await page.goto(`/dashboard/account/${ACCOUNT}/broadcast/templates`);
  await expect(page.getByText("diwali_offer").filter({ visible: true }).first()).toBeVisible({ timeout: 30_000 });
  await page.getByRole("button", { name: "Preview diwali_offer" }).filter({ visible: true }).first().click();
  const sheet = page.getByRole("dialog").last();
  await expect(sheet).toBeVisible();
  await page.waitForTimeout(800);
  // The sheet from its title down, with a strip of the template list beside it.
  await capture(page, `${DIR}/step-1.webp`, PRODUCT, async () =>
    focusClip(page, [sheet.getByText("diwali_offer").first(), sheet.getByText("WhatsApp preview"), sheet.getByText(/Diwali check-up offer/).first()], A, { pad: 20, grow: "end", within: { ...(await pageArea(page)), y: 0, height: page.viewportSize()!.height } }),
  );
});

test("step-2 audience", async ({ page }) => {
  await openCreate(page, 1100);
  await capture(page, `${DIR}/step-2.webp`, PRODUCT, async () =>
    focusClip(page, [page.locator("#wa-audience").getByText("Audience", { exact: true }), page.locator("#wa-audience").getByText("whitening")], A, { pad: 24, grow: "end", within: await pageArea(page) }),
    { bottom: true, color: "#F9FAFB" },
  );
});

test("step-3 schedule", async ({ page }) => {
  await openCreate(page);
  const schedule = page.locator("#wa-schedule");
  await schedule.scrollIntoViewIfNeeded();
  await schedule.getByRole("radio", { name: /Schedule/ }).click();
  await schedule.locator("#wa-when").click().catch(async () => schedule.getByRole("button").last().click());
  const picker = page.getByRole("dialog").last();
  await expect(picker).toBeVisible();
  await picker.getByRole("button", { name: /^24$|24 / }).first().click().catch(() => picker.getByText("24", { exact: true }).click());
  await picker.getByRole("button", { name: "6:00 PM" }).click();
  await page.waitForTimeout(400);
  await spotlight(page, 0.3);
  await capture(page, `${DIR}/step-3.webp`, PRODUCT, async () =>
    focusClip(page, [picker, schedule.getByRole("radio", { name: /Schedule/ })], A, { pad: 24, maxWidth: READABLE_WIDTH + 40, within: await pageArea(page) }),
  );
});

test("step-4 results", async ({ page }) => {
  await page.setViewportSize({ width: 900, height: 1400 });
  await openReport(page);
  const recipients = page.getByText("Recipients").first();
  await recipients.scrollIntoViewIfNeeded();
  await page.waitForTimeout(400);
  await capture(page, `${DIR}/step-4.webp`, PRODUCT, async () =>
    focusClip(page, [recipients, page.getByRole("textbox", { name: /Name or number/ }).or(page.getByPlaceholder("Name or number")).first(), page.getByText("Page 1 of").first()], A, { pad: 24, grow: "start", maxWidth: READABLE_WIDTH + 40, within: await pageArea(page) }),
    { bottom: true },
  );
});
