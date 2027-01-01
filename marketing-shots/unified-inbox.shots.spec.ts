import { expect, test, type Page } from "@playwright/test";
import { ACCOUNT, API, envelope, stubApp } from "../e2e/support/app-stubs";
import { stubInbox, stubTeam } from "./demo-data";
import { aspectOf, capture, focusClip, pageArea, PRODUCT, READABLE_WIDTH, spotlight } from "./shots-helpers";

// /product/unified-inbox: hero + 3 steps, 1280 × 960 close-ups in images/products/unified-inbox/.

const A = aspectOf(PRODUCT);
const DIR = "products/unified-inbox";

const CANNED = [
  { id: "r1", name: "Pricing", shortcut: "pricing", type: "text", text: "Our plans start at ₹999/month. The annual Growth plan is ₹2,499/month with 3 seats.", status: "PUBLISHED", favourite: true, createdByName: "Aanya", createdAt: "2026-11-01T00:00:00.000Z", media: null },
  { id: "r2", name: "Address", shortcut: "address", type: "text", text: "We're at 2nd floor, Sector 62, Noida. Open Mon–Sat.", status: "PUBLISHED", favourite: false, createdByName: "Aanya", createdAt: "2026-11-02T00:00:00.000Z", media: null },
  { id: "r3", name: "Business hours", shortcut: "hours", type: "text", text: "We're open 10 AM to 7 PM, Monday to Saturday.", status: "PUBLISHED", favourite: false, createdByName: "Rohit", createdAt: "2026-11-03T00:00:00.000Z", media: null },
  { id: "r4", name: "Price list (PDF)", shortcut: "price_list", type: "document", text: "Here's our latest price list", status: "PUBLISHED", favourite: false, createdByName: "Rohit", createdAt: "2026-11-04T00:00:00.000Z", media: { url: "https://cdn.example.com/price.pdf", fileName: "price-list.pdf", mimeType: "application/pdf", size: 120000 } },
];

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await stubApp(page);
});

async function openChat(page: Page) {
  await stubTeam(page);
  await stubInbox(page);
  await page.route(`${API}/api/whatsapp/account/${ACCOUNT}/canned-messages**`, (r) => r.fulfill({ json: envelope({ docs: CANNED }) }));
  await page.goto(`/dashboard/account/${ACCOUNT}/live-chat?conversation=c1`);
  await expect(page.getByText("tomorrow around 11").last()).toBeVisible({ timeout: 30_000 });
}

test("hero", async ({ page }) => {
  await page.setViewportSize({ width: 1040, height: 900 });
  await openChat(page);
  // The mixed-channel list and the open chat.
  await capture(page, `${DIR}/hero.webp`, PRODUCT, async () =>
    focusClip(page, [page.getByRole("heading", { name: "Inbox" }), page.getByRole("button", { name: "More chat actions" }), page.getByText("tomorrow around 11").last()], A, { pad: 16, grow: "end", maxWidth: READABLE_WIDTH + 40, within: await pageArea(page) }),
    { bottom: true },
  );
});

test("step-1 channels", async ({ page }) => {
  const overview = {
    checkedAt: new Date().toISOString(),
    items: {
      whatsapp: { status: "connected", integrationId: "int-wa", connectedAt: "2026-11-02T10:00:00.000Z", details: { phone: "+91 98765 43210", verifiedName: "Sunrise Dental", qualityRating: "GREEN", messagingLimit: "TIER_1K", business: "Sunrise Dental", waba: "Sunrise Dental" }, stats: { chats30d: 412, leads30d: 58 } },
      instagram: { status: "connected", integrationId: "int-fb", connectedAt: "2026-11-05T10:00:00.000Z", details: { accounts: [{ id: "ig1", username: "sunrise.dental", pageName: "Sunrise Dental" }] }, stats: { chats30d: 37, leads30d: 6 } },
      facebook: { status: "connected", integrationId: "int-fb", connectedAt: "2026-11-05T10:00:00.000Z", details: { pages: [{ id: "p1", name: "Sunrise Dental", webhookSubscribed: true, active: true }], pagesWithoutLeads: 0 }, stats: { leads30d: 124, chats30d: 9 } },
      website_chat: { status: "built_in", details: { chatbots: 2, live: 2 }, stats: { chats30d: 90, leads30d: 14 } },
      lead_forms: { status: "built_in", details: { forms: 2, live: 1 }, stats: { leads30d: 31 } },
      webhooks: { status: "not_connected", details: { tokens: 0, active: 0, lastUsedAt: null }, stats: { leads30d: 0 } },
      email: { status: "built_in", details: { sender: "kyra" }, stats: {} },
    },
  };
  await page.route(`${API}/api/integration/${ACCOUNT}`, (route) => route.fulfill({ json: envelope({ doc: overview }) }));
  await page.goto("/dashboard/settings/integrations");
  await expect(page.getByText("WhatsApp").first()).toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(600);
  await capture(page, `${DIR}/step-1.webp`, PRODUCT, async () =>
    focusClip(page, [page.getByRole("heading", { name: "Integrations" }).first(), page.getByText("Website chat", { exact: false }).first()], A, { pad: 24, grow: "end", within: await pageArea(page) }),
    { bottom: true, color: "#F9FAFB" },
  );
});

test("step-2 canned replies", async ({ page }) => {
  await openChat(page);
  const box = page.getByRole("textbox", { name: "Message" });
  await box.click();
  await box.pressSequentially("/");
  await expect(page.getByText("/pricing").first()).toBeVisible();
  await page.waitForTimeout(300);
  await spotlight(page, 0.55);
  const popup = page.getByText("/pricing").first().locator("xpath=ancestor::*[.//text()[contains(., '/hours')]][1]");
  await capture(page, `${DIR}/step-2.webp`, PRODUCT, async () =>
    focusClip(page, [popup, box], A, { pad: 28, grow: "start", maxWidth: READABLE_WIDTH + 40, within: await pageArea(page) }),
  );
});

test("step-3 assign", async ({ page }) => {
  await openChat(page);
  await page.getByRole("button", { name: /^Assigned to / }).click();
  const menu = page.getByRole("menu");
  await expect(menu).toBeVisible();
  await page.waitForTimeout(300);
  await spotlight(page, 0.55);
  await capture(page, `${DIR}/step-3.webp`, PRODUCT, async () =>
    focusClip(page, [menu, page.getByRole("button", { name: /^Assigned to / })], A, { pad: 32, grow: "start", minWidth: 640, maxWidth: READABLE_WIDTH + 40, within: await pageArea(page) }),
  );
});
