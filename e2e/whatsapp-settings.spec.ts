import { expect, test, type Page } from "@playwright/test";
import { ACCOUNT, API, clippedContent, envelope, growToContent, stubApp } from "./support/app-stubs";

// Settings › WhatsApp: overview and sub-pages at desktop / tablet / phone, light + dark.
// Screenshots: test-results/whatsapp-*.png

const BASE = "/dashboard/settings/whatsapp";

const counts = (sent: number, received: number) => ({
  sent,
  delivered: Math.round(sent * 0.9),
  read: Math.round(sent * 0.6),
  failed: 1,
  received,
  deliveredRate: 90,
  readRate: 60,
  failedRate: 10,
});

const OVERVIEW = {
  checkedAt: "2026-12-10T10:00:00.000Z",
  period: { days: 30, from: "2026-11-10", to: "2026-12-10", timezone: "Asia/Kolkata" },
  account: {
    integrationId: "int-wa",
    connectedAt: "2026-08-30T00:00:00.000Z",
    isConnected: true,
    webhookSubscribed: true,
    lastInboundAt: "2026-12-10T08:00:00.000Z",
    live: { checkedAt: "2026-12-10T10:00:00.000Z", ok: true, error: null },
    onboardingCompleted: true,
    lastProfileSyncAt: "2026-12-10T10:00:00.000Z",
    phone: {
      id: "936855592849645",
      display: "+91 79063 51589",
      verifiedName: "Northstar Realty and Infrastructure Solutions",
      qualityRating: "GREEN",
      messagingLimitTier: "TIER_250",
      accountMode: "LIVE",
      nameStatus: "AVAILABLE_WITHOUT_REVIEW",
      codeVerificationStatus: "VERIFIED",
      newNameStatus: null,
      platformType: "CLOUD_API",
      status: "CONNECTED",
      throughputLevel: "STANDARD",
      isOfficialBusinessAccount: false,
      isOnBizApp: false,
    },
    business: { id: "1099880925678751", name: "Northstar Pvt Ltd" },
    waba: { id: "1140099627931861", name: "Northstar WABA", timezone: "71", marketingMessagesStatus: null },
    profile: { about: "Homes in Pune", description: "", email: "hello@example.com", address: "", websites: ["https://example.com"], vertical: "", profilePictureUrl: "" },
  },
  messages: {
    current: counts(10, 12),
    previous: counts(16, 9),
    trend: Array.from({ length: 30 }, (_, i) => ({ date: `2026-11-${String((i % 28) + 1).padStart(2, "0")}`, sent: (i * 7) % 5, received: (i * 3) % 4 })),
  },
  chats: { started: 6, replyWindowOpen: 2 },
  templates: { total: 4, approved: 2, pending: 1, rejected: 1, paused: 0, draft: 0 },
  cannedReplies: 3,
  campaigns: [{ id: "c1", name: "Diwali offer", status: "completed", recipients: 120, sent: 120, delivered: 110, read: 80, replied: 12, failed: 2, createdAt: "2026-11-01T00:00:00.000Z" }],
};

const CANNED = [
  { id: "r1", name: "Price list", shortcut: "price_list", type: "document", text: "Our latest prices", status: "PUBLISHED", favourite: true, createdByName: "Asha", createdAt: "2026-11-01T00:00:00.000Z", media: { url: "https://cdn.example.com/price.pdf", fileName: "price.pdf", mimeType: "application/pdf", size: 120000 } },
  { id: "r2", name: "Greeting", shortcut: "hi", type: "text", text: "Hi! How can we help?", status: "PUBLISHED", favourite: false, createdByName: "Asha", createdAt: "2026-11-02T00:00:00.000Z", media: null },
];

const TEMPLATES = [
  { id: "t1", name: "order_update", category: "UTILITY", status: "APPROVED", language: "en_IN", isFavourite: true, lastUsedAt: null, createdAt: "2026-12-08T00:00:00.000Z", components: [{ type: "BODY", text: "Hi {{1}}, your order {{2}} has shipped." }, { type: "BUTTONS", buttons: [{ type: "URL", text: "Track order" }] }] },
  { id: "t2", name: "diwali_offer", category: "MARKETING", status: "PENDING", language: "hi", isFavourite: false, lastUsedAt: null, createdAt: "2026-12-08T00:00:00.000Z", components: [{ type: "HEADER", format: "IMAGE" }, { type: "BODY", text: "शुभ दीपावली, {{1}}!" }] },
  { id: "t3", name: "otp_login", category: "AUTHENTICATION", status: "REJECTED", rejectedReason: "INVALID_FORMAT", language: "en_IN", isFavourite: false, lastUsedAt: null, createdAt: "2026-12-08T00:00:00.000Z", components: [{ type: "BODY", text: "{{1}} is your verification code." }, { type: "BUTTONS", buttons: [{ type: "OTP", text: "Copy code" }] }] },
];

async function stub(page: Page) {
  await stubApp(page);
  await page.route(`${API}/api/integration/${ACCOUNT}/whatsapp`, (r) =>
    r.fulfill({ json: envelope({ doc: { connected: true, data: { phoneNumberInfo: { displayPhoneNumber: "+91 79063 51589", platformType: "CLOUD_API" }, businessInfo: { name: "Northstar" } } } }) }),
  );
  await page.route(`${API}/api/whatsapp/account/${ACCOUNT}/overview**`, (r) => r.fulfill({ json: envelope({ doc: OVERVIEW }) }));
  await page.route(`${API}/api/whatsapp/account/${ACCOUNT}/canned-messages**`, (r) => r.fulfill({ json: envelope({ docs: CANNED }) }));
  await page.route(`${API}/api/whatsapp/account/${ACCOUNT}/templates**`, (r) =>
    r.fulfill({ json: envelope({ docs: TEMPLATES, counts: { all: 3, draft: 0, pending: 1, approved: 1, actionRequired: 1 }, pagination: { page: 1, limit: 20, totalDocs: 3, totalPages: 1 } }) }),
  );
}

async function shoot(page: Page, name: string, width: number) {
  await growToContent(page, width);
  await page.screenshot({ path: `test-results/whatsapp-${name}.png` });
  await page.evaluate(() => document.documentElement.classList.add("dark"));
  await page.waitForTimeout(500);
  await page.screenshot({ path: `test-results/whatsapp-${name}-dark.png` });
  await page.evaluate(() => document.documentElement.classList.remove("dark"));
}

/** Every child box sits inside its card (nothing pokes past rounded corners). */
const spills = (page: Page, selector: string) =>
  page.locator(selector).evaluate((card) => {
    const outer = card.getBoundingClientRect();
    return Array.from(card.querySelectorAll<HTMLElement>("*"))
      .map((el) => el.getBoundingClientRect())
      .filter((b) => b.width && (b.left < outer.left - 1 || b.right > outer.right + 1 || b.bottom > outer.bottom + 1)).length;
  });

for (const size of [
  { name: "desktop", width: 1440, height: 900 },
  { name: "tablet", width: 834, height: 1112 },
  { name: "phone", width: 390, height: 844 },
]) {
  test(`whatsapp overview (${size.name})`, async ({ page }) => {
    await page.setViewportSize(size);
    await stub(page);
    await page.goto(`${BASE}/overview`);
    await expect(page.getByRole("heading", { name: "Account health" })).toBeVisible({ timeout: 30_000 });

    // The long display name shows in full, with its status in words.
    await expect(page.getByText("Northstar Realty and Infrastructure Solutions").first()).toBeVisible();
    await expect(page.getByText("Approved (no review needed)").first()).toBeVisible();
    await expect(page.getByText("250 customers / day").first()).toBeVisible();
    expect(await spills(page, 'section[aria-labelledby="wa-health"]')).toBe(0);
    expect.soft(await clippedContent(page)).toEqual([]);
    await shoot(page, `overview-${size.name}`, size.width);
  });

  test(`whatsapp connect page, not connected (${size.name})`, async ({ page }) => {
    await page.setViewportSize(size);
    await stub(page);
    // Registered after stub(), so it wins: this workspace has no WhatsApp yet.
    await page.route(`${API}/api/integration/${ACCOUNT}/whatsapp`, (r) => r.fulfill({ json: envelope({ doc: { connected: false, data: null } }) }));
    await page.goto(BASE);
    await expect(page.getByRole("heading", { name: "Number & connection" })).toBeVisible({ timeout: 30_000 });
    await expect(page.getByText("WhatsApp isn't connected to this account")).toBeVisible();
    await expect(page.getByRole("button", { name: /Connect WhatsApp/ })).toBeVisible();
    // Inside the WhatsApp menu, with Number & connection marked as the current page.
    await expect(page.locator('[aria-current="page"]:visible', { hasText: "Number & connection" }).first()).toBeVisible();
    expect.soft(await clippedContent(page)).toEqual([]);
    await shoot(page, `connect-${size.name}`, size.width);
  });

  test(`whatsapp sub-pages (${size.name})`, async ({ page }) => {
    test.setTimeout(120_000); // five pages in one test
    await page.setViewportSize(size);
    await stub(page);

    await page.goto(`${BASE}/optin`);
    await expect(page.getByRole("heading", { name: "Opt-out keywords" })).toBeVisible({ timeout: 30_000 });
    expect.soft(await clippedContent(page)).toEqual([]);
    await shoot(page, `optin-${size.name}`, size.width);

    await page.setViewportSize(size);
    await page.goto(`${BASE}/canned-messages`);
    await expect(page.getByRole("cell", { name: "Price list", exact: true })).toBeVisible({ timeout: 30_000 });
    await page.getByRole("button", { name: "Preview Price list" }).click();
    await expect(page.getByRole("dialog")).toContainText("/price_list");
    await page.keyboard.press("Escape");
    expect.soft(await clippedContent(page)).toEqual([]);
    await shoot(page, `canned-${size.name}`, size.width);

    await page.setViewportSize(size);
    await page.goto(`${BASE}/canned-messages/r1/edit`);
    await expect(page.getByRole("heading", { name: "Edit saved reply" })).toBeVisible({ timeout: 30_000 });
    await expect(page.getByRole("radio", { name: /Document/ })).toHaveAttribute("aria-checked", "true");
    expect.soft(await clippedContent(page)).toEqual([]);
    await shoot(page, `canned-edit-${size.name}`, size.width);

    await page.setViewportSize(size);
    await page.goto(`${BASE}/template-messages`);
    await expect(page.getByRole("heading", { name: "Templates" })).toBeVisible({ timeout: 30_000 });
    await expect(page.getByText("otp_login")).toBeVisible({ timeout: 30_000 });
    expect.soft(await clippedContent(page)).toEqual([]);
    await shoot(page, `templates-${size.name}`, size.width);
    await page.getByRole("button", { name: "Preview otp_login" }).click();
    await expect(page.getByRole("dialog")).toContainText("Rejection reason");
    await page.waitForTimeout(700); // let the sheet finish sliding in
    await page.screenshot({ path: `test-results/whatsapp-template-preview-${size.name}.png` });
    await page.keyboard.press("Escape");

    await page.setViewportSize(size);

    await page.goto(`${BASE}/setting`);
    await expect(page.getByRole("heading", { name: "Number & connection" })).toBeVisible({ timeout: 30_000 });
    await page.getByRole("button", { name: "Disconnect" }).click();
    await expect(page.getByRole("alertdialog")).toContainText("Disconnect WhatsApp now?");
    expect.soft(await clippedContent(page)).toEqual([]);
    await shoot(page, `number-${size.name}`, size.width);
  });
}

test("whatsapp live chat rules and template builder render (desktop)", async ({ page }) => {
  const size = { width: 1440, height: 900 };
  for (const [path, heading, name] of [
    ["chat-setting", "Live chat rules", "live-chat"],
    ["template-messages/create", "New template", "template-create"],
  ] as const) {
    await page.setViewportSize(size);
    await stub(page);
    await page.goto(`${BASE}/${path}`);
    await expect(page.getByRole("heading", { name: heading }).first()).toBeVisible({ timeout: 30_000 });
    await page.waitForTimeout(800);
    expect.soft(await clippedContent(page)).toEqual([]);
    await shoot(page, `${name}-desktop`, size.width);
  }
});

test("whatsapp template builder edit step (desktop)", async ({ page }) => {
  const size = { width: 1440, height: 900 };
  await page.setViewportSize(size);
  await stub(page);
  await page.goto(`${BASE}/template-messages/create`);
  await page.getByRole("button", { name: "Marketing", exact: true }).last().click();
  await page.getByRole("button", { name: "Next" }).click();
  await expect(page.getByText(/Body/i).first()).toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(600);
  expect.soft(await clippedContent(page)).toEqual([]);
  await shoot(page, "template-edit-desktop", size.width);
});
