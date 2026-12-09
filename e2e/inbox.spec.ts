import { expect, test, type Page } from "@playwright/test";

import { ACCOUNT, API, clippedContent, envelope, stubApp } from "./support/app-stubs";

/**
 * Inbox (Figma "N6") at phone, tablet and desktop widths against a stubbed API.
 * Screenshots: test-results/inbox-<size>(-dark).png. Run: npm run test:e2e -- e2e/inbox.spec.ts
 */

// Edge channel: set for Chromium in playwright.config.ts (PW_CHANNEL); Firefox / WebKit run with PW_ALL_BROWSERS=1.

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
    id: "c4",
    platform: "whatsapp",
    status: "open",
    contact: { name: "Meera Iyer", phoneNumber: "+91 90000 22334" },
    lastMessage: { text: "Is the demo still on for today?", from: "user", type: "text" },
    unreadCount: 1,
    customerWindowExpiresAt: hoursFromNow(0.66),
    createdAt: minutesAgo(1500),
    updatedAt: minutesAgo(1400),
  },
  {
    id: "c5",
    platform: "whatsapp",
    status: "open",
    contact: { name: "Arjun Mehta", phoneNumber: "+91 90000 55667" },
    lastMessage: { text: "Sending the documents tonight", from: "user", type: "text" },
    unreadCount: 0,
    customerWindowExpiresAt: hoursFromNow(2.5),
    createdAt: minutesAgo(1400),
    updatedAt: minutesAgo(1290),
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

type Seen = { notes: string[]; lists: string[]; followUps: { title: string; dueAt: string }[] };

const leadOfPriya = {
  id: "l1",
  name: "Priya Raman",
  phone: "+91 98200 11223",
  email: "priya@example.com",
  stage: "qualified",
  source: { name: "whatsapp" },
  convertedAt: minutesAgo(120),
  conversionSource: "whatsapp_ai_agent",
};

function windowOf(c: (typeof conversations)[number], now = Date.now()) {
  if (c.platform !== "whatsapp") return null;
  return c.customerWindowExpiresAt ? new Date(c.customerWindowExpiresAt).getTime() - now : -1;
}

async function stubInbox(page: Page, seen: Seen = { notes: [], lists: [], followUps: [] }) {
  await stubApp(page);
  const followUps: Record<string, unknown>[] = [];
  const followUpRoute = async (route: import("@playwright/test").Route) => {
    const req = route.request();
    if (req.method() === "POST") {
      const body = req.postDataJSON() as { title: string; dueAt: string };
      seen.followUps.push(body);
      const doc = { id: `f${followUps.length + 1}`, title: body.title || "Follow up with Priya Raman", dueAt: body.dueAt, done: false, completedAt: null, assignee: { id: "1", name: "Aanya Sharma" }, entityType: "conversation", entityId: "c1", linked: false, createdAt: new Date().toISOString() };
      followUps.push(doc);
      return route.fulfill({ json: envelope({ doc }) });
    }
    return route.fulfill({ json: envelope({ docs: followUps }) });
  };
  await page.route(`${API}/api/account/${ACCOUNT}/inbox/conversations**`, async (route) => {
    const url = new URL(route.request().url());
    const parts = url.pathname.split("/conversations")[1].split("/").filter(Boolean);
    if (!parts.length) {
      seen.lists.push(url.search);
      const platform = url.searchParams.get("platform");
      const win = url.searchParams.get("window");
      const within = Number(url.searchParams.get("within") || 3) * 3600_000;
      const inWindow = (c: (typeof conversations)[number], w: string | null) => {
        const left = windowOf(c);
        if (!w) return true;
        if (left === null) return false;
        if (w === "active") return left > 0;
        if (w === "expired") return left <= 0;
        return left > 0 && left <= within;
      };
      let docs = conversations.filter((c) => (!platform || c.platform === platform) && inWindow(c, win));
      if (win === "expiring") docs = docs.sort((a, b) => (windowOf(a) ?? 0) - (windowOf(b) ?? 0));
      const count = (w: string) => conversations.filter((c) => (!platform || c.platform === platform) && inWindow(c, w)).length;
      return route.fulfill({
        json: envelope({
          docs,
          counts: { all: 5, channels: { whatsapp: 4, chatbot: 1 }, unread: 3, unassigned: 4, mine: 1, window: { active: count("active"), expiring: count("expiring"), expired: count("expired"), within: within / 3600_000 } },
          meta: { page: 1, limit: 30, totalDocs: docs.length, hasNextPage: false },
        }),
      });
    }
    const [id, action] = parts;
    if (action === "follow-ups") return followUpRoute(route);
    if (action === "lead") return route.fulfill({ json: envelope({ doc: id === "c1" ? leadOfPriya : null }) });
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

test("Expiring soon lists chats about to close, most urgent first", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const seen = await stubInbox(page);
  await page.goto(inboxUrl());
  await page.getByRole("tab", { name: /Expiring/ }).click();
  await expect(page).toHaveURL(/window=expiring/);
  const rows = page.getByRole("list").first().getByRole("button");
  await expect(rows).toHaveCount(2);
  await expect(rows.nth(0)).toContainText("Meera Iyer");
  await expect(rows.nth(1)).toContainText("Arjun Mehta");
  await expect(rows.nth(0)).toContainText(/m left/);
  expect(seen.lists.at(-1)).toContain("within=3");
  await page.screenshot({ path: "test-results/inbox-expiring-desktop.png" });

  await page.getByRole("radio", { name: "1h" }).click();
  await expect(page).toHaveURL(/within=1/);
  await expect(rows).toHaveCount(1);
  await page.getByRole("switch", { name: /already replied/ }).click();
  await expect(page).toHaveURL(/replied=1/);
  await expect.poll(() => seen.lists.at(-1)).toContain("waiting=false");

  await page.getByRole("tab", { name: /^Expired/ }).click();
  await expect(page.getByText("Rahul Verma").first()).toBeVisible();
  await page.evaluate(() => document.documentElement.classList.add("dark"));
  await page.waitForTimeout(200);
  await page.screenshot({ path: "test-results/inbox-expired-desktop-dark.png" });
});

test("phone: reply-window tabs fit and the expiring list works", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await stubInbox(page);
  await page.goto(inboxUrl("?window=expiring"));
  await expect(page.getByText("Meera Iyer").first()).toBeVisible();
  const clipped = await clippedContent(page);
  await page.screenshot({ path: "test-results/inbox-expiring-phone.png" });
  expect.soft(clipped, clipped.join("\n")).toEqual([]);
});

test("a follow-up set from the chat header shows in the header and the profile", async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 1000 });
  const seen = await stubInbox(page);
  await page.goto(inboxUrl("?conversation=c1"));
  await page.getByRole("button", { name: "Set a follow-up" }).click();
  await page.getByRole("textbox", { name: "Follow-up note" }).fill("Send the annual pricing PDF");
  await page.getByRole("radio", { name: "Tomorrow 10 AM" }).click();
  await page.screenshot({ path: "test-results/inbox-follow-up-picker.png" });
  await page.getByRole("button", { name: "Set reminder" }).click();
  await expect.poll(() => seen.followUps.length).toBe(1);
  const due = new Date(seen.followUps[0].dueAt);
  expect([due.getHours(), due.getMinutes(), due.getTime() > Date.now()]).toEqual([10, 0, true]);
  expect(seen.followUps[0].title).toBe("Send the annual pricing PDF");

  await expect(page.getByRole("button", { name: /^Follow-up Tomorrow/ })).toBeVisible();
  const profile = page.getByRole("complementary", { name: "Contact profile" });
  await expect(profile.getByText("Send the annual pricing PDF")).toBeVisible();
  await expect(profile.getByText(/Converted on WhatsApp/)).toBeVisible();
  await expect(profile.getByText(/h \d+m left/)).toBeVisible();
  await page.screenshot({ path: "test-results/inbox-profile-desktop.png" });
  await page.evaluate(() => document.documentElement.classList.add("dark"));
  await page.waitForTimeout(200);
  await page.screenshot({ path: "test-results/inbox-profile-desktop-dark.png" });
});

test("lead page shows its follow-ups and its WhatsApp chat", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await stubInbox(page);
  const lead = { id: "l1", accountId: ACCOUNT, name: "Priya Raman", email: "priya@example.com", phone: "+91 98200 11223", stage: "qualified", status: "active", source: { name: "whatsapp" }, tags: [], notes: [], emails: [], convertedAt: minutesAgo(120), conversionSource: "whatsapp_ai_agent", createdAt: minutesAgo(3000), updatedAt: minutesAgo(60) };
  await page.route(`${API}/api/account/${ACCOUNT}/lead/l1/details`, (route) => route.fulfill({ json: envelope({ doc: lead }) }));
  await page.route(`${API}/api/account/${ACCOUNT}/lead/l1/conversations`, (route) => route.fulfill({ json: envelope({ docs: [conversations[0]] }) }));
  await page.route(`${API}/api/account/${ACCOUNT}/lead/l1/follow-ups`, (route) =>
    route.fulfill({ json: envelope({ docs: [{ id: "f9", title: "Call about the annual plan", dueAt: hoursFromNow(-2), done: false, completedAt: null, assignee: { id: "1", name: "Aanya Sharma" }, entityType: "conversation", entityId: "c1", linked: true, createdAt: null }] }) }),
  );
  await page.goto(`/dashboard/account/${ACCOUNT}/leads/l1/lead-details`);
  const followUps = page.getByRole("region", { name: "Follow-ups" });
  await expect(followUps.getByText("Call about the annual plan")).toBeVisible();
  await expect(followUps.getByText(/Overdue/)).toBeVisible();
  await expect(followUps.getByText("From the chat")).toBeVisible();
  const chats = page.getByRole("region", { name: "Chats" });
  await expect(chats.getByText(/Converted in a WhatsApp chat/)).toBeVisible();
  await expect(chats.getByText(/Reply window: \d+h/)).toBeVisible();
  await page.screenshot({ path: "test-results/lead-follow-ups-desktop.png" });
  await chats.getByRole("link").first().click();
  await expect(page).toHaveURL(/live-chat\?conversation=c1/);
});

for (const size of [
  { name: "desktop", width: 1600, height: 1000 },
  { name: "phone", width: 390, height: 844 },
]) {
  test(`custom date and time picker sets a follow-up (${size.name})`, async ({ page, browserName }) => {
    await page.setViewportSize({ width: size.width, height: size.height });
    const seen = await stubInbox(page);
    await page.goto(inboxUrl("?conversation=c1"));
    await page.getByRole("button", { name: "Set a follow-up" }).click();
    await page.getByRole("button", { name: "Pick a date and time" }).click();
    // No native date/time inputs anywhere in the popover.
    await expect(page.locator('input[type="date"], input[type="datetime-local"], input[type="time"]')).toHaveCount(0);

    await page.getByRole("button", { name: "Next month" }).click();
    const target = new Date();
    target.setMonth(target.getMonth() + 1, 15);
    const dayName = target.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).replace(",", "");
    await page.getByRole("button", { name: new RegExp(`^${dayName}`) }).click();
    await page.getByRole("button", { name: "3:00 PM" }).click();
    await page.getByRole("button", { name: "Minute up" }).click();
    await page.getByRole("button", { name: "Minute up" }).click();
    await expect(page.getByRole("spinbutton", { name: "Minute" })).toHaveAttribute("aria-valuetext", "30");
    await page.screenshot({ path: `test-results/date-time-picker-${size.name}-${browserName}.png` });
    await page.evaluate(() => document.documentElement.classList.add("dark"));
    await page.waitForTimeout(150);
    await page.screenshot({ path: `test-results/date-time-picker-${size.name}-${browserName}-dark.png` });

    const setReminder = page.getByRole("button", { name: "Set reminder" });
    await setReminder.scrollIntoViewIfNeeded();
    await setReminder.click();
    await expect.poll(() => seen.followUps.length).toBe(1);
    const due = new Date(seen.followUps[0].dueAt);
    expect([due.getFullYear(), due.getMonth(), due.getDate(), due.getHours(), due.getMinutes()]).toEqual([target.getFullYear(), target.getMonth(), 15, 15, 30]);
  });
}
