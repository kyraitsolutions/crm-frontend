import { expect, test, type Page } from "@playwright/test";
import { ACCOUNT, API, envelope, stubApp } from "../e2e/support/app-stubs";
import { ago, withFeatures } from "./demo-data";
import { aspectOf, capture, focusClip, pageArea, PRODUCT, READABLE_WIDTH, spotlight } from "./shots-helpers";

// /product/email-marketing: hero + 4 steps, 1280 × 960 close-ups. Fake data only.

const A = aspectOf(PRODUCT);
const DIR = "products/email-marketing";
const BASE = `/dashboard/account/${ACCOUNT}/email-marketing`;
const EM = `${API}/api/email-marketing/${ACCOUNT}`;
const PHOTO = "https://images.unsplash.com/photo-1606811841689-23dfddce3e95?w=1200";

// A designed newsletter, as a template would produce it (shown in previews).
const NEWSLETTER = `<table width="100%" cellpadding="0" cellspacing="0" style="background:#f4f6fb;font-family:Arial,Helvetica,sans-serif;color:#1f2937"><tr><td align="center" style="padding:28px 12px">
<table width="600" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:14px;overflow:hidden">
<tr><td style="padding:18px 28px;font-weight:700;font-size:18px;color:#0f766e">🦷 Sunrise Dental</td></tr>
<tr><td><img src="${PHOTO}" width="600" style="display:block;width:100%;height:230px;object-fit:cover" alt=""></td></tr>
<tr><td style="padding:28px 28px 8px"><h1 style="margin:0 0 12px;font-size:26px;line-height:1.25;color:#111827">Your winter smile check-up, {{firstName}}</h1>
<p style="margin:0 0 18px;font-size:15px;line-height:1.6;color:#4b5563">Cold weather can make teeth sensitive. Book a 20-minute check-up this month and get a free fluoride treatment.</p>
<a href="#" style="display:inline-block;background:#0f766e;color:#fff;padding:12px 22px;border-radius:8px;font-weight:700;text-decoration:none">Book my check-up</a></td></tr>
<tr><td style="padding:24px 28px 30px"><table width="100%" cellpadding="0" cellspacing="0"><tr>
<td width="33%" style="padding-right:8px;font-size:13px;color:#4b5563"><b style="color:#111827">₹499</b><br>Check-up and cleaning</td>
<td width="33%" style="padding:0 8px;font-size:13px;color:#4b5563"><b style="color:#111827">Sat open</b><br>9 am to 2 pm</td>
<td width="33%" style="padding-left:8px;font-size:13px;color:#4b5563"><b style="color:#111827">20% off</b><br>Whitening till Jan 15</td>
</tr></table></td></tr></table></td></tr></table>`;

// The same email written in the editor (headings, picture, button link).
const WRITTEN = `<h2>Your winter smile check-up, {{firstName}} 🦷</h2><p><img src="${PHOTO}"></p><p>Cold weather can make teeth sensitive. Book a 20-minute check-up this month and get a <strong>free fluoride treatment</strong>.</p><p><a href="https://sunrisedental.example/book" target="_blank">Book my check-up →</a></p><h3>This month at Sunrise</h3><ul><li><strong>₹499</strong> check-up and cleaning</li><li>Open Saturdays, 9 am to 2 pm</li><li><strong>20% off</strong> whitening till Jan 15</li></ul><p>See you soon,<br>Dr. Meera and the Sunrise team</p>`;

const verified = (n: number) => ({ valid: Math.round(n * 0.9), risky: Math.round(n * 0.05), invalid: Math.round(n * 0.02), unknown: 0, unchecked: n - Math.round(n * 0.9) - Math.round(n * 0.05) - Math.round(n * 0.02) });
const group = (id: string, name: string, color: string, n: number, description: string, sources: string[], checkedDaysAgo?: number) => ({
  id,
  name,
  description,
  color,
  memberCount: n,
  counts: checkedDaysAgo === undefined ? { valid: 0, risky: 0, invalid: 0, unknown: 0, unchecked: n } : verified(n),
  columns: ["email", "name"],
  sources: sources.map((type) => ({ type, label: type, added: n, at: ago(60 * 24 * 10) })),
  lastVerifiedAt: checkedDaysAgo === undefined ? undefined : ago(60 * 24 * checkedDaysAgo),
  createdAt: ago(60 * 24 * 40),
  updatedAt: ago(60 * 24 * 2),
});
const GROUPS = [
  group("g1", "Past patients", "emerald", 2840, "Everyone seen in the last 2 years", ["upload", "contacts"], 3),
  group("g2", "Newsletter sign-ups", "violet", 1215, "From the website footer form", ["contacts"], 6),
  group("g3", "Whitening enquiries", "sky", 342, "Asked about whitening on WhatsApp", ["google_sheet"], 1),
  group("g4", "Corporate wellness", "slate", 608, "Employees of partner companies", ["upload"], 12),
  group("g5", "Kids' check-ups", "amber", 457, "Parents who booked for children", ["paste", "contacts"], 8),
  group("g6", "Lapsed 12+ months", "rose", 930, "No visit in over a year", ["contacts"]),
];

const draft = (html: string) => ({
  id: "d1",
  name: "Winter check-up 2026",
  subject: "Your winter smile check-up, {{firstName}}",
  previewText: "Free fluoride treatment with every check-up this month",
  fromName: "Sunrise Dental",
  fromEmail: "care@sunrisedental.example",
  html,
  status: "DRAFT",
  audience: { mode: "groups", groupIds: ["g1", "g2"], filters: {} },
});

async function stubEmail(page: Page, html = NEWSLETTER) {
  await withFeatures(page, { EMAIL_MARKETING: true });
  await page.route(`${EM}/**`, (route) => route.fulfill({ json: envelope({ docs: [], doc: {}, pagination: { totalDocs: 0, totalPages: 0 } }) }));
  await page.route(`${EM}/groups**`, (route) => route.fulfill({ json: envelope({ docs: GROUPS, pagination: { totalDocs: GROUPS.length, totalPages: 1 } }) }));
  await page.route(`${EM}/templates**`, (route) => route.fulfill({ json: envelope({ docs: [] }) }));
  await page.route(`${EM}/campaigns/d1`, (route) => route.fulfill({ json: envelope({ doc: draft(html) }) }));
  await page.route(`${EM}/audiences/preview`, (route) => route.fulfill({ json: envelope({ doc: { audience: 4055, unique: 3912, eligible: 3874, excluded: 38 } }) }));
}

async function openDraft(page: Page, step: "Setup" | "Content" | "Review" | "Send", html = NEWSLETTER) {
  await stubEmail(page, html);
  await page.goto(`${BASE}/campaigns/create?draft=d1`);
  await expect(page.getByRole("heading", { name: "Winter check-up 2026" })).toBeVisible({ timeout: 30_000 });
  if (step !== "Setup") await page.getByRole("navigation", { name: "Steps" }).getByRole("button", { name: new RegExp(step) }).click();
  await page.waitForTimeout(1200);
  await page.evaluate(() => window.scrollTo(0, 0));
}

const REPORT = {
  campaign: { id: "c1", name: "Winter check-up 2026", subject: "Your winter smile check-up", status: "COMPLETED", startedAt: ago(60 * 26), completedAt: ago(60 * 25), totalRecipients: 3874, fromName: "Sunrise Dental", fromEmail: "care@sunrisedental.example", html: NEWSLETTER },
  totals: { sent: 3874, delivered: 3801, opened: 1786, clicked: 412, bounced: 73, unsubscribed: 11, complained: 1 },
  rates: { deliveredRate: 98.1, openRate: 47, clickRate: 10.8, bounceRate: 1.9, unsubscribeRate: 0.3, complaintRate: 0.03 },
  timeline: {
    unit: "hour",
    points: Array.from({ length: 24 }, (_, i) => {
      const at = new Date(Date.now() - (26 - i) * 3600_000);
      const curve = Math.round(420 * Math.exp(-i / 3.2) * (i === 0 ? 0.55 : 1) + 18 + (i % 5) * 4);
      return { at: at.toISOString(), opens: curve, clicks: Math.round(curve * 0.22) };
    }),
  },
  links: [
    { url: "https://sunrisedental.example/book", clicks: 318, people: 290 },
    { url: "https://sunrisedental.example/whitening", clicks: 84, people: 77 },
    { url: "https://sunrisedental.example/hours", clicks: 31, people: 30 },
  ],
  devices: [
    { label: "Mobile", count: 1214, percent: 68 },
    { label: "Desktop", count: 518, percent: 29 },
    { label: "Tablet", count: 54, percent: 3 },
  ],
  clients: [
    { label: "Gmail", count: 1180, percent: 66 },
    { label: "Apple Mail", count: 393, percent: 22 },
    { label: "Outlook", count: 213, percent: 12 },
  ],
  bounces: { hard: 41, soft: 32, reasons: [{ label: "Mailbox doesn't exist", smtp: "550 5.1.1", kind: "hard", count: 41 }], domains: [{ domain: "example.com", count: 12 }] },
};

async function openReport(page: Page) {
  await stubEmail(page);
  await page.route(`${EM}/campaigns/c1/report`, (route) => route.fulfill({ json: envelope({ doc: REPORT }) }));
  await page.goto(`${BASE}/campaigns/c1`);
  await expect(page.getByRole("heading", { name: "Winter check-up 2026" })).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText("Opens and clicks over time")).toBeVisible();
  await page.waitForTimeout(1200);
}

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await stubApp(page);
});

test("hero", async ({ page }) => {
  await page.setViewportSize({ width: 1180, height: 1500 });
  await openDraft(page, "Review");
  const preview = page.locator("section").filter({ has: page.getByRole("heading", { name: "Preview", exact: true }) });
  await expect(preview.frameLocator("iframe").getByText("Book my check-up")).toBeVisible({ timeout: 15_000 });
  // The preview is the point: drop the checklist above it.
  await page.locator("section").filter({ has: page.getByRole("heading", { name: "Checklist" }) }).evaluate((el) => ((el as HTMLElement).style.display = "none"));
  await page.waitForTimeout(1500);
  await capture(page, `${DIR}/hero.webp`, PRODUCT, async () =>
    focusClip(page, [preview.getByRole("heading", { name: "Preview", exact: true }), preview.locator("iframe")], A, { pad: 20, grow: "end", maxWidth: READABLE_WIDTH + 40, within: await pageArea(page) }),
    { bottom: true, color: "#F9FAFB" },
  );
});

test("step-1 content", async ({ page }) => {
  await page.setViewportSize({ width: 1100, height: 1400 });
  await openDraft(page, "Content", WRITTEN);
  const editor = page.locator("#cc-html");
  await expect(editor.locator(".ql-editor img")).toBeVisible();
  // A banner-sized picture, as it would be in a real newsletter.
  await page.addStyleTag({ content: "#cc-html .ql-editor img{width:100%;height:210px;object-fit:cover;border-radius:10px}" });
  await page.waitForTimeout(1500);
  const card = page.locator("section").filter({ has: page.getByRole("heading", { name: "Email content" }) });
  await capture(page, `${DIR}/step-1.webp`, PRODUCT, async () => focusClip(page, [card.getByRole("heading", { name: "Email content" }), editor.locator(".ql-editor img")], A, { pad: 24, grow: "end", maxWidth: READABLE_WIDTH + 40, within: await pageArea(page) }), { bottom: true, color: "#F9FAFB" });
});

test("step-2 groups", async ({ page }) => {
  // Two columns, three rows: fills the 4:3 frame.
  await page.setViewportSize({ width: 760, height: 1100 });
  await stubEmail(page);
  await page.goto(`${BASE}/groups`);
  await expect(page.getByText("Past patients")).toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(800);
  await capture(page, `${DIR}/step-2.webp`, PRODUCT, async () =>
    focusClip(page, [page.getByRole("heading", { name: "Groups" }), page.getByRole("button", { name: "New group" }), page.getByText("Past patients")], A, { pad: 24, grow: "end", within: await pageArea(page) }),
    { bottom: true, color: "#F9FAFB" },
  );
});

test("step-3 schedule", async ({ page }) => {
  await page.setViewportSize({ width: 1000, height: 1300 });
  await openDraft(page, "Send");
  const when = page.locator("section").filter({ has: page.getByRole("heading", { name: "When should it go out?" }) });
  await when.getByRole("radio", { name: /Schedule/ }).click();
  await when.getByRole("button", { name: /Send on|Pick a date/ }).first().click();
  const picker = page.getByRole("dialog").last();
  await expect(picker).toBeVisible();
  await picker.getByRole("button", { name: /^24$|24 / }).first().click().catch(() => picker.getByText("24", { exact: true }).click());
  await picker.getByRole("button", { name: "9:00 AM" }).click();
  // The summary column would be cut at the edge: leave it out.
  await page.locator("aside").first().evaluate((el) => ((el as HTMLElement).style.visibility = "hidden"));
  await page.waitForTimeout(400);
  await spotlight(page, 0.3);
  await capture(page, `${DIR}/step-3.webp`, PRODUCT, async () =>
    focusClip(page, [picker, when.getByText("Send on", { exact: true })], A, { pad: 24, within: await pageArea(page) }),
  );
});

test("step-4 report", async ({ page }) => {
  await page.setViewportSize({ width: 800, height: 1200 });
  await openReport(page);
  await capture(page, `${DIR}/step-4.webp`, PRODUCT, async () =>
    focusClip(page, [page.getByRole("region", { name: "Key numbers" })], A, { pad: 24, grow: "end", maxWidth: READABLE_WIDTH + 40, within: await pageArea(page) }),
    { right: true, bottom: true, color: "#F9FAFB" },
  );
});
