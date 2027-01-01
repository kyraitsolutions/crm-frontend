import { expect, test, type Page } from "@playwright/test";
import { ACCOUNT, API, envelope, stubApp } from "../e2e/support/app-stubs";
import { ago, conversations, node, stubFlow, stubInbox, stubTeam, withFeatures } from "./demo-data";
import { aspectOf, capture, focusClip, inside, pageArea, PRODUCT, spotlight } from "./shots-helpers";

// /product/whatsapp-chatbot: steps 1–4, 1280 × 960 close-ups. The hero is a phone (made in Recraft).
// One business throughout: Sunrise Dental, the clinic from the hero.

const A = aspectOf(PRODUCT);
const DIR = "products/whatsapp-chatbot";
const CLINIC_PHOTO = "https://images.unsplash.com/photo-1629909613654-28e377c37b09?w=900";

const counts = (sent: number, received: number) => ({ sent, delivered: Math.round(sent * 0.97), read: Math.round(sent * 0.81), failed: 2, received, deliveredRate: 97, readRate: 81, failedRate: 1 });

const OVERVIEW = {
  checkedAt: new Date().toISOString(),
  period: { days: 30, from: "2026-11-20", to: "2026-12-20", timezone: "Asia/Kolkata" },
  account: {
    integrationId: "int-wa",
    connectedAt: "2026-08-30T00:00:00.000Z",
    isConnected: true,
    webhookSubscribed: true,
    lastInboundAt: ago(3),
    live: { checkedAt: new Date().toISOString(), ok: true, error: null },
    onboardingCompleted: true,
    lastProfileSyncAt: ago(30),
    phone: {
      id: "936855592849645",
      display: "+91 98200 45120",
      verifiedName: "Sunrise Dental",
      qualityRating: "GREEN",
      messagingLimitTier: "TIER_1K",
      accountMode: "LIVE",
      nameStatus: "APPROVED",
      codeVerificationStatus: "VERIFIED",
      newNameStatus: null,
      platformType: "CLOUD_API",
      status: "CONNECTED",
      throughputLevel: "STANDARD",
      isOfficialBusinessAccount: false,
      isOnBizApp: false,
    },
    business: { id: "1099880925678751", name: "Sunrise Dental Pvt Ltd" },
    waba: { id: "1140099627931861", name: "Sunrise Dental", timezone: "71", marketingMessagesStatus: null },
    profile: { about: "Family dentistry in Pune", description: "", email: "", address: "", websites: [], vertical: "HEALTH", profilePictureUrl: "" },
  },
  messages: {
    current: counts(1842, 1310),
    previous: counts(1420, 990),
    trend: Array.from({ length: 30 }, (_, i) => ({ date: `2026-11-${String((i % 28) + 1).padStart(2, "0")}`, sent: 40 + ((i * 17) % 35), received: 28 + ((i * 11) % 30) })),
  },
  chats: { started: 412, replyWindowOpen: 37 },
  templates: { total: 8, approved: 7, pending: 1, rejected: 0, paused: 0, draft: 0 },
  cannedReplies: 6,
  campaigns: [],
};

async function connected(page: Page) {
  await withFeatures(page, { WHATSAPP_MESSAGING: true, CHATBOTS: true });
  await page.route(`${API}/api/integration/${ACCOUNT}/whatsapp`, (r) =>
    r.fulfill({ json: envelope({ doc: { connected: true, data: { phoneNumberInfo: { displayPhoneNumber: "+91 98200 45120", platformType: "CLOUD_API" }, businessInfo: { name: "Sunrise Dental" } } } }) }),
  );
  await page.route(`${API}/api/whatsapp/account/${ACCOUNT}/overview**`, (r) => r.fulfill({ json: envelope({ doc: OVERVIEW }) }));
}

test.beforeEach(async ({ page }) => {
  await stubApp(page);
});

test("step-1 connected number", async ({ page }) => {
  await page.setViewportSize({ width: 1180, height: 1300 });
  await connected(page);
  await page.goto("/dashboard/settings/whatsapp/overview");
  await expect(page.getByRole("heading", { name: "Account health" })).toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(1200);
  await capture(page, `${DIR}/step-1.webp`, PRODUCT, async () =>
    focusClip(page, [page.locator('section[aria-labelledby="wa-health"]')], A, { pad: 20, grow: "end", within: await pageArea(page) }),
    { bottom: true },
  );
});

const reply = (id: string, title: string) => ({ type: "reply", reply: { id, title } });

test("step-2 flow", async ({ page }) => {
  await page.setViewportSize({ width: 1700, height: 1100 });
  await stubFlow(page, {
    name: "Sunrise Dental · WhatsApp",
    nodes: [
      node("n1", "send_message", "Send Message", 0, 60, [
        { id: "m1", type: "image", image: { link: CLINIC_PHOTO } },
        { id: "m2", type: "text", content: "Hi! 👋 Welcome to Sunrise Dental." },
      ]),
      node("n2", "button", "Text Buttons", 400, 60, { type: "interactive", interactive: { type: "button", header: { type: "text", text: "" }, body: { text: "What can we help you with?" }, footer: { text: "" }, action: { buttons: [reply("b1", "Book appointment"), reply("b2", "Pricing"), reply("b3", "Talk to us")] } } }),
      node("n3", "list", "List", 800, 0, {
        type: "interactive",
        interactive: {
          type: "list",
          header: { type: "text", text: "" },
          body: { text: "Which treatment do you need?" },
          footer: { text: "" },
          action: {
            button: "View treatments",
            sections: [
              {
                title: "Treatments",
                rows: [
                  { id: "r1", title: "Check-up & cleaning", description: "₹499 · 45 min" },
                  { id: "r2", title: "Teeth whitening", description: "₹3,999 · 1 hr" },
                  { id: "r3", title: "Braces consultation", description: "Free · 30 min" },
                ],
              },
            ],
          },
        },
      }),
      node("n4", "send_message", "Send Message", 800, 520, [{ id: "m3", type: "text", content: "Here's our 2026 price list. Reply BOOK any time to pick a slot." }]),
      node("n5", "handoff", "Request Intervention", 1200, 120, { type: "handoff", handoff: { note: "Patient wants to talk to the front desk", reason: "", priority: "normal", customerMessage: "Connecting you to our front desk." } }),
    ],
    edges: [
      { id: "x1", source: "n1", target: "n2" },
      { id: "x2", source: "n2", target: "n3", sourceHandle: "b1" },
      { id: "x3", source: "n2", target: "n4", sourceHandle: "b2" },
      { id: "x4", source: "n2", target: "n5", sourceHandle: "b3" },
    ],
  });
  await page.goto("/dashboard/settings/chatflows/f1/flow-builder");
  await expect(page.getByText("Sunrise Dental · WhatsApp").first()).toBeVisible({ timeout: 30_000 });
  await page.addStyleTag({ content: ".react-flow__edgelabel-renderer{display:none!important}" });
  await page.waitForTimeout(2000);
  if (process.env.PROBE) await page.screenshot({ path: "test-results/wa-flow.png" });
  await capture(page, `${DIR}/step-2.webp`, PRODUCT, async () => focusClip(page, ['.react-flow__node[data-id="n2"]', '.react-flow__node[data-id="n3"]'], A, { pad: 24, within: await inside(page, page.locator(".react-flow").first()) }));
});

test("step-3 what starts it", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1100 });
  await connected(page);
  await page.route(`${API}/api/whatsapp/account/${ACCOUNT}/live-chat/context**`, (r) =>
    r.fulfill({
      json: envelope({
        doc: {
          settings: {
            autoResolve: { enabled: true, mode: "flow", chatFlowId: "f1", aiAgentId: null, scheduleMode: "always" },
            workingHours: { timezone: "Asia/Kolkata", days: [] },
            welcomeMessage: { enabled: false, type: "text", text: "" },
            offHoursMessage: { enabled: false, type: "text", text: "" },
          },
          flows: [
            { id: "f1", name: "Sunrise Dental · WhatsApp", status: "published", isPublished: true },
            { id: "f2", name: "Whitening offer", status: "published", isPublished: true },
          ],
          templates: [],
          aiAgent: { configured: false, id: null, available: true },
        },
      }),
    }),
  );
  await page.goto("/dashboard/settings/whatsapp/chat-setting");
  await expect(page.getByText("Auto Resolve Chats")).toBeVisible({ timeout: 30_000 });
  await page.getByRole("button", { name: "Configure", exact: true }).first().click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText("Configure auto resolve")).toBeVisible();
  await page.waitForTimeout(600);
  await spotlight(page, 0.45);
  await capture(page, `${DIR}/step-3.webp`, PRODUCT, async () => focusClip(page, [dialog.getByText("Published chatflow"), dialog.getByText("Welcome and off-hours messages stay off", { exact: false })], A, { pad: 40, minWidth: 660, within: await pageArea(page) }));
});

const bot = (id: string, minutes: number, extra: Record<string, unknown>) => ({ messageId: id, conversationId: "c1", from: "bot", status: "read", createdAt: ago(minutes), ...extra });
const user = (id: string, minutes: number, extra: Record<string, unknown>) => ({ messageId: id, conversationId: "c1", from: "user", createdAt: ago(minutes), ...extra });

const THREAD = [
  user("m1", 14, { type: "text", body: { text: "Hi" } }),
  bot("m2", 14, { type: "interactive", interactive: { type: "button", body: { text: "Hi Priya! 👋 Welcome to Sunrise Dental. What can we help you with?" }, action: { buttons: [reply("b1", "Book appointment"), reply("b2", "Pricing"), reply("b3", "Talk to us")] } } }),
  user("m3", 13, { type: "interactive", interactive: { type: "button_reply", button_reply: { id: "b1", title: "Book appointment" } } }),
  bot("m4", 13, { type: "interactive", interactive: { type: "list", body: { text: "Which treatment do you need?" }, action: { button: "View treatments", sections: [{ title: "Treatments", rows: [{ id: "r1", title: "Check-up & cleaning", description: "₹499 · 45 min" }, { id: "r2", title: "Teeth whitening", description: "₹3,999 · 1 hr" }] }] } } }),
  user("m5", 12, { type: "interactive", interactive: { type: "list_reply", list_reply: { id: "r1", title: "Check-up & cleaning", description: "₹499 · 45 min" } } }),
  bot("m6", 12, { type: "text", body: { text: "Great choice! Which day suits you?" } }),
  user("m7", 11, { type: "text", body: { text: "Saturday morning" } }),
  bot("m8", 11, { type: "text", body: { text: "Booked ✅ Saturday, 10:30 AM with Dr. Mehta. See you then!" } }),
];

test("step-4 inbox", async ({ page }) => {
  await page.setViewportSize({ width: 1240, height: 1080 });
  await stubTeam(page);
  await stubInbox(page);
  const first = { ...conversations[0], tags: ["appointment"], lastMessage: { text: "Booked ✅ Saturday, 10:30 AM with Dr. Mehta.", from: "bot", type: "text", status: "read" }, unreadCount: 0, updatedAt: ago(11), metadata: {} };
  await page.route(`${API}/api/account/${ACCOUNT}/inbox/conversations**`, (route) => {
    const url = new URL(route.request().url());
    const rest = url.pathname.split("/conversations")[1];
    if (!rest || rest === "/") return route.fulfill({ json: envelope({ docs: [first, ...conversations.slice(1)], counts: { all: 7, channels: { whatsapp: 4, instagram: 1, chatbot: 1, telegram: 1 }, unread: 2, unassigned: 4, mine: 1, window: { active: 5, expiring: 1, expired: 0, within: 3 } }, meta: { page: 1, limit: 30, totalDocs: 7, hasNextPage: false } }) });
    if (rest === "/c1/messages") return route.fulfill({ json: envelope({ docs: THREAD, notes: [], hasMore: false, nextBefore: null }) });
    if (rest === "/c1") return route.fulfill({ json: envelope({ doc: first }) });
    return route.fallback();
  });
  await page.goto(`/dashboard/account/${ACCOUNT}/live-chat?conversation=c1`);
  await expect(page.getByText("See you then!").last()).toBeVisible({ timeout: 30_000 });
  // The thread is the story here; the profile pane only adds noise.
  const hide = page.getByRole("button", { name: "Hide profile" });
  if (await hide.isVisible()) await hide.click();
  await page.waitForTimeout(1500);
  if (process.env.PROBE) await page.screenshot({ path: "test-results/wa-inbox.png" });
  await capture(page, `${DIR}/step-4.webp`, PRODUCT, async () =>
    focusClip(page, [page.getByText("Book appointment").last(), page.getByText("See you then!").last()], A, { pad: 24, within: await pageArea(page) }),
  );
});
