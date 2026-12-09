import { expect, test, type Page } from "@playwright/test";

import { ACCOUNT, API, clippedContent, envelope, stubApp } from "./support/app-stubs";

/**
 * Inbox (Figma "N6") at phone, tablet and desktop widths against a stubbed API.
 * Screenshots: test-results/inbox-<size>(-dark).png. Run: npm run test:e2e -- e2e/inbox.spec.ts
 */

if (process.env.PW_CHANNEL) test.use({ channel: process.env.PW_CHANNEL });

const hoursFromNow = (h: number) => new Date(Date.now() + h * 3600_000).toISOString();
const minutesAgo = (m: number) => new Date(Date.now() - m * 60_000).toISOString();

const conversations = [
  {
    id: "c1",
    platform: "whatsapp",
    status: "open",
    contact: { name: "Priya Raman", phoneNumber: "+91 98200 11223", email: "priya@example.com" },
    lastMessage: { text: "Can you share the pricing for the annual plan?", from: "user", type: "text" },
    unreadCount: 2,
    customerWindowExpiresAt: hoursFromNow(21),
    createdAt: minutesAgo(600),
    updatedAt: minutesAgo(3),
    inboundCount: 6,
    outboundCount: 4,
    tags: [],
    metadata: { liveChat: { assigneeId: "1", assigneeName: "Aanya Sharma" } },
  },
  {
    id: "c2",
    platform: "whatsapp",
    status: "open",
    contact: { name: "Rahul Verma", phoneNumber: "+91 99876 54321" },
    lastMessage: { text: "Thanks, got it", from: "me", type: "text", status: "read" },
    unreadCount: 0,
    customerWindowExpiresAt: hoursFromNow(-5),
    createdAt: minutesAgo(3000),
    updatedAt: minutesAgo(90),
  },
  {
    id: "c3",
    platform: "chatbot",
    status: "pending",
    contact: { name: "Website visitor" },
    lastMessage: { text: "Do you integrate with Shopify?", from: "user", type: "text" },
    unreadCount: 1,
    createdAt: minutesAgo(200),
    updatedAt: minutesAgo(40),
  },
];

const messages = (id: string) => ({
  docs: [
    { messageId: `${id}-1`, conversationId: id, from: "user", type: "text", body: { text: "Hi! I saw your ad on Instagram." }, createdAt: minutesAgo(60) },
    { messageId: `${id}-2`, conversationId: id, from: "bot", type: "text", body: { text: "Hello! How can we help today?" }, status: "read", createdAt: minutesAgo(59) },
    { messageId: `${id}-3`, conversationId: id, from: "user", type: "text", body: { text: "Can you share the pricing for the annual plan?" }, createdAt: minutesAgo(3) },
  ],
  notes: [{ id: `${id}-n1`, conversationId: id, kind: "event", text: "Conversation assigned to Aanya Sharma", createdAt: minutesAgo(30) }],
  hasMore: false,
  nextBefore: null,
});

async function stubInbox(page: Page, seen: { notes: string[]; lists: string[] } = { notes: [], lists: [] }) {
  await stubApp(page);
  await page.route(`${API}/api/account/${ACCOUNT}/inbox/conversations**`, async (route) => {
    const url = new URL(route.request().url());
    const parts = url.pathname.split("/conversations")[1].split("/").filter(Boolean);
    if (!parts.length) {
      seen.lists.push(url.search);
      const platform = url.searchParams.get("platform");
      const docs = conversations.filter((c) => !platform || c.platform === platform);
      return route.fulfill({
        json: envelope({ docs, counts: { all: 3, channels: { whatsapp: 2, chatbot: 1 }, unread: 2, unassigned: 2, mine: 1 }, meta: { page: 1, limit: 30, totalDocs: docs.length, hasNextPage: false } }),
      });
    }
    const [id, action] = parts;
    if (action === "messages") return route.fulfill({ json: envelope(messages(id)) });
    if (action === "notes") {
      const text = (route.request().postDataJSON() as { text: string }).text;
      seen.notes.push(text);
      return route.fulfill({ json: envelope({ doc: { id: `n-${seen.notes.length}`, conversationId: id, kind: "note", text, authorName: "Aanya Sharma", createdAt: new Date().toISOString() } }) });
    }
    if (action === "read") return route.fulfill({ json: envelope({ doc: {} }) });
    return route.fulfill({ json: envelope({ doc: conversations.find((c) => c.id === id) ?? null }) });
  });
  await page.route(`${API}/api/whatsapp/account/${ACCOUNT}/templates**`, (route) =>
    route.fulfill({
      json: envelope({
        docs: [
          { id: "t1", name: "follow_up_pricing", status: "APPROVED", language: "en", category: "MARKETING", components: [{ type: "BODY", text: "Hi! Following up on your pricing question. Reply YES to get the brochure." }] },
          { id: "t2", name: "order_update", status: "APPROVED", language: "en", category: "UTILITY", components: [{ type: "BODY", text: "Your order is on its way." }] },
        ],
      }),
    }),
  );
  return seen;
}

const inboxUrl = (q = "") => `/dashboard/account/${ACCOUNT}/live-chat${q}`;

for (const size of [
  { name: "phone", width: 390, height: 844 },
  { name: "tablet", width: 1024, height: 900 },
  { name: "desktop", width: 1600, height: 1000 },
]) {
  test(`inbox fits the ${size.name} screen (${size.width}px)`, async ({ page }) => {
    await page.setViewportSize({ width: size.width, height: size.height });
    await stubInbox(page);
    await page.goto(inboxUrl(size.name === "phone" ? "" : "?conversation=c1"));
    await expect(page.getByText("Priya Raman").first()).toBeVisible();

    if (size.name === "phone") {
      await page.screenshot({ path: `test-results/inbox-phone-list.png` });
      await page.getByText("Priya Raman").first().click();
      await expect(page.getByRole("button", { name: "Back to conversations" })).toBeVisible();
    }
    await expect(page.getByText("Can you share the pricing for the annual plan?").last()).toBeVisible();
    await expect(page.getByRole("textbox", { name: "Message" })).toBeVisible();
    if (size.name === "desktop") await expect(page.getByRole("complementary", { name: "Contact profile" })).toBeVisible();
    else await expect(page.getByRole("complementary", { name: "Contact profile" })).toHaveCount(0);

    const clipped = await clippedContent(page);
    await page.screenshot({ path: `test-results/inbox-${size.name}.png` });
    await page.evaluate(() => document.documentElement.classList.add("dark"));
    await page.waitForTimeout(200);
    await page.screenshot({ path: `test-results/inbox-${size.name}-dark.png` });
    expect.soft(clipped, clipped.join("\n")).toEqual([]);
  });
}

test("tablet opens the profile as a drawer; phone opens it as a page and goes back", async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 900 });
  await stubInbox(page);
  await page.goto(inboxUrl("?conversation=c1"));
  await page.getByRole("button", { name: /profile/i }).first().click();
  const drawer = page.getByRole("dialog");
  await expect(drawer.getByText("priya@example.com")).toBeVisible();
  await page.waitForTimeout(600); // slide-in
  await page.screenshot({ path: "test-results/inbox-tablet-profile.png" });
  await drawer.getByRole("button", { name: "Close profile" }).click();
  await expect(drawer).toHaveCount(0);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: /profile/i }).first().click();
  await expect(page).toHaveURL(/pane=profile/);
  await expect(page.getByRole("complementary", { name: "Contact profile" })).toBeVisible();
  await page.screenshot({ path: "test-results/inbox-phone-profile.png" });
  await page.getByRole("button", { name: "Close profile" }).click();
  await expect(page.getByRole("textbox", { name: "Message" })).toBeVisible();
});

test("an expired WhatsApp window only allows an approved template", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await stubInbox(page);
  await page.goto(inboxUrl("?conversation=c2"));
  await expect(page.getByText("Only approved templates can be sent")).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Message" })).toHaveCount(0);
  await page.screenshot({ path: "test-results/inbox-phone-expired.png" });
  await page.getByRole("button", { name: "Choose template" }).click();
  await page.getByRole("radio", { name: /Follow up pricing/ }).click();
  await expect(page.getByText("Following up on your pricing question", { exact: false }).last()).toBeVisible();
  await expect(page.getByRole("button", { name: "Use template" })).toBeEnabled();
  await page.screenshot({ path: "test-results/inbox-phone-templates.png" });
  await page.evaluate(() => document.documentElement.classList.add("dark"));
  await page.waitForTimeout(200);
  await page.screenshot({ path: "test-results/inbox-phone-templates-dark.png" });
});

test("an internal note is saved and shown in the chat", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const seen = await stubInbox(page);
  await page.goto(inboxUrl("?conversation=c1"));
  await page.getByRole("tab", { name: "Internal note" }).click();
  await page.getByRole("textbox", { name: "Internal note" }).fill("Send the annual brochure tomorrow");
  await page.getByRole("button", { name: "Add note" }).click();
  await expect.poll(() => seen.notes).toEqual(["Send the annual brochure tomorrow"]);
  await expect(page.getByText("Send the annual brochure tomorrow").first()).toBeVisible();
  await expect(page.getByText("Only your team sees this").first()).toBeVisible();
});

test("channel tabs and deep links live in the address", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const seen = await stubInbox(page);
  await page.goto(inboxUrl("?channel=chatbot"));
  await expect(page.getByText("Website visitor").first()).toBeVisible();
  await expect(page.getByText("Priya Raman")).toHaveCount(0);
  expect(seen.lists.some((q) => q.includes("platform=chatbot"))).toBe(true);

  await page.getByText("Website visitor").first().click();
  await expect(page).toHaveURL(/conversation=c3/);
  await expect(page.getByText(/isn't available yet/)).toBeVisible();

  await page.goto(inboxUrl("?conversation=missing"));
  await expect(page.getByText("Chat not found")).toBeVisible();
});
