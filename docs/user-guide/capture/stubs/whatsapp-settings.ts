// Generated from e2e/whatsapp-settings.spec.ts (data and stubs only). Re-run gen-stubs to refresh.
/* eslint-disable */
// @ts-nocheck
import { expect, test, type Page } from "@playwright/test";
import { ACCOUNT, API, clippedContent, envelope, growToContent, stubApp } from "../../../../e2e/support/app-stubs";

// Settings › WhatsApp: overview and sub-pages at desktop / tablet / phone, light + dark.
// Screenshots: test-results/whatsapp-*.png

export const BASE = "/dashboard/settings/whatsapp";

export const counts = (sent: number, received: number) => ({
  sent,
  delivered: Math.round(sent * 0.9),
  read: Math.round(sent * 0.6),
  failed: 1,
  received,
  deliveredRate: 90,
  readRate: 60,
  failedRate: 10,
});

export const OVERVIEW = {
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

export const CANNED = [
  { id: "r1", name: "Price list", shortcut: "price_list", type: "document", text: "Our latest prices", status: "PUBLISHED", favourite: true, createdByName: "Asha", createdAt: "2026-11-01T00:00:00.000Z", media: { url: "https://cdn.example.com/price.pdf", fileName: "price.pdf", mimeType: "application/pdf", size: 120000 } },
  { id: "r2", name: "Greeting", shortcut: "hi", type: "text", text: "Hi! How can we help?", status: "PUBLISHED", favourite: false, createdByName: "Asha", createdAt: "2026-11-02T00:00:00.000Z", media: null },
];

export const TEMPLATES = [
  { id: "t1", name: "order_update", category: "UTILITY", status: "APPROVED", language: "en_IN", isFavourite: true, lastUsedAt: null, createdAt: "2026-12-08T00:00:00.000Z", components: [{ type: "BODY", text: "Hi {{1}}, your order {{2}} has shipped." }, { type: "BUTTONS", buttons: [{ type: "URL", text: "Track order" }] }] },
  { id: "t2", name: "diwali_offer", category: "MARKETING", status: "PENDING", language: "hi", isFavourite: false, lastUsedAt: null, createdAt: "2026-12-08T00:00:00.000Z", components: [{ type: "HEADER", format: "IMAGE" }, { type: "BODY", text: "शुभ दीपावली, {{1}}!" }] },
  { id: "t3", name: "otp_login", category: "AUTHENTICATION", status: "REJECTED", rejectedReason: "INVALID_FORMAT", language: "en_IN", isFavourite: false, lastUsedAt: null, createdAt: "2026-12-08T00:00:00.000Z", components: [{ type: "BODY", text: "{{1}} is your verification code." }, { type: "BUTTONS", buttons: [{ type: "OTP", text: "Copy code" }] }] },
];

export async function stub(page: Page) {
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

export async function shoot(page: Page, name: string, width: number) {
  await growToContent(page, width);
  await page.screenshot({ path: `test-results/whatsapp-${name}.png` });
  await page.evaluate(() => document.documentElement.classList.add("dark"));
  await page.waitForTimeout(500);
  await page.screenshot({ path: `test-results/whatsapp-${name}-dark.png` });
  await page.evaluate(() => document.documentElement.classList.remove("dark"));
}

/** Every child box sits inside its card (nothing pokes past rounded corners). */
export const spills = (page: Page, selector: string) =>
  page.locator(selector).evaluate((card) => {
    const outer = card.getBoundingClientRect();
    return Array.from(card.querySelectorAll<HTMLElement>("*"))
      .map((el) => el.getBoundingClientRect())
      .filter((b) => b.width && (b.left < outer.left - 1 || b.right > outer.right + 1 || b.bottom > outer.bottom + 1)).length;
  });
