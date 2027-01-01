import type { Page } from "@playwright/test";
import { ACCOUNT, API, envelope } from "../e2e/support/app-stubs";

// Fake demo data for the marketing screenshots (no real customers anywhere).

export const ago = (m: number) => new Date(Date.now() - m * 60_000).toISOString();
export const ahead = (h: number) => new Date(Date.now() + h * 3600_000).toISOString();

export async function withFeatures(page: Page, features: Record<string, boolean>) {
  await page.route(`${API}/api/subscription`, (route) =>
    route.fulfill({ json: envelope({ doc: { isExpired: false, isActive: true, isTrial: false, features, limits: {}, usage: {}, plan: { name: "Pro" }, trial: { daysRemaining: 0 }, expirationPrompt: { shouldShow: false } } }) }),
  );
}

// ── Team, stages ────────────────────────────────────────────────────────────
export const stages = ["New", "Contacted", "Follow up", "Qualified", "Proposal", "Won", "Lost"].map((label, order) => ({ _id: `s${order}`, key: label.toLowerCase().replace(" ", "_"), label, order }));
export const owners = [
  { userId: "1", email: "aanya@kyra.test", userProfile: { firstName: "Aanya", lastName: "Sharma" } },
  { userId: "2", email: "rohit@kyra.test", userProfile: { firstName: "Rohit", lastName: "Menon" } },
  { userId: "3", email: "sara@kyra.test", userProfile: { firstName: "Sara", lastName: "Khan" } },
  { userId: "4", email: "vikram@kyra.test", userProfile: { firstName: "Vikram", lastName: "Nair" } },
  { userId: "5", email: "neha@kyra.test", userProfile: { firstName: "Neha", lastName: "Joshi" } },
];
export const owner = (i: number) => ({ id: owners[i].userId, name: `${owners[i].userProfile.firstName} ${owners[i].userProfile.lastName}` });

export async function stubTeam(page: Page) {
  await page.route(`${API}/api/configuration**`, (route) => route.fulfill({ json: envelope({ doc: { values: stages } }) }));
  await page.route(`${API}/api/team**`, (route) => route.fulfill({ json: envelope({ docs: owners }) }));
}

// ── Inbox ───────────────────────────────────────────────────────────────────
export const conversations = [
  { id: "c1", platform: "whatsapp", status: "open", contact: { name: "Priya Raman", phoneNumber: "+91 98200 11223", email: "priya@example.com" }, lastMessage: { text: "Can you share the pricing for the annual plan?", from: "user", type: "text" }, unreadCount: 2, customerWindowExpiresAt: ahead(21), createdAt: ago(600), updatedAt: ago(2), tags: ["pricing", "annual"], metadata: { liveChat: { assigneeId: "1", assigneeName: "Aanya Sharma" } } },
  { id: "c6", platform: "instagram", status: "open", contact: { name: "Kabir Malhotra" }, lastMessage: { text: "Do you have a demo video?", from: "user", type: "text" }, unreadCount: 1, customerWindowExpiresAt: ahead(18), createdAt: ago(300), updatedAt: ago(14) },
  { id: "c3", platform: "chatbot", status: "open", contact: { name: "Website visitor" }, lastMessage: { text: "Do you integrate with Shopify?", from: "user", type: "text" }, unreadCount: 1, createdAt: ago(200), updatedAt: ago(32) },
  { id: "c2", platform: "whatsapp", status: "open", contact: { name: "Rahul Verma", phoneNumber: "+91 99876 54321" }, lastMessage: { text: "Thanks, got it", from: "me", type: "text", status: "read" }, unreadCount: 0, customerWindowExpiresAt: ahead(9), createdAt: ago(3000), updatedAt: ago(75) },
  { id: "c4", platform: "whatsapp", status: "open", contact: { name: "Meera Iyer", phoneNumber: "+91 90000 22334" }, lastMessage: { text: "Is the demo still on for today?", from: "user", type: "text" }, unreadCount: 0, customerWindowExpiresAt: ahead(4), createdAt: ago(1500), updatedAt: ago(140) },
  { id: "c7", platform: "telegram", status: "open", contact: { name: "Neha Kapoor" }, lastMessage: { text: "Perfect, see you on Monday", from: "user", type: "text" }, unreadCount: 0, createdAt: ago(2500), updatedAt: ago(220) },
  { id: "c5", platform: "whatsapp", status: "open", contact: { name: "Arjun Mehta", phoneNumber: "+91 90000 55667" }, lastMessage: { text: "Sending the documents tonight", from: "user", type: "text" }, unreadCount: 0, customerWindowExpiresAt: ahead(2.5), createdAt: ago(1400), updatedAt: ago(300) },
];
export const chat = (id: string) => ({
  docs: [
    { messageId: `${id}-1`, conversationId: id, from: "user", type: "text", body: { text: "Hi! I saw your ad on Instagram. Do you work with small clinics?" }, createdAt: ago(40) },
    { messageId: `${id}-2`, conversationId: id, from: "bot", type: "text", body: { text: "Hello Priya! Yes, we help 200+ clinics manage leads and WhatsApp chats in one place. 😊" }, status: "read", createdAt: ago(39) },
    { messageId: `${id}-3`, conversationId: id, from: "user", type: "text", body: { text: "Great. Can you share the pricing for the annual plan?" }, createdAt: ago(6) },
    { messageId: `${id}-4`, conversationId: id, from: "me", type: "text", body: { text: "Sure! The annual Growth plan is ₹2,499/month, billed yearly, with 3 team seats. Shall I book a quick demo for you?" }, status: "read", createdAt: ago(4) },
    { messageId: `${id}-5`, conversationId: id, from: "user", type: "text", body: { text: "Yes please, tomorrow around 11?" }, createdAt: ago(2) },
  ],
  notes: [{ id: `${id}-n1`, conversationId: id, kind: "event", text: "Conversation assigned to Aanya Sharma", createdAt: ago(20) }],
  hasMore: false,
  nextBefore: null,
});

export async function stubInbox(page: Page) {
  await page.route(`${API}/api/account/${ACCOUNT}/inbox/conversations**`, async (route) => {
    const url = new URL(route.request().url());
    const [id, action] = url.pathname.split("/conversations")[1].split("/").filter(Boolean);
    if (!id) {
      return route.fulfill({
        json: envelope({
          docs: conversations,
          counts: { all: 7, channels: { whatsapp: 4, instagram: 1, chatbot: 1, telegram: 1 }, unread: 3, unassigned: 4, mine: 1, window: { active: 5, expiring: 1, expired: 0, within: 3 } },
          meta: { page: 1, limit: 30, totalDocs: 7, hasNextPage: false },
        }),
      });
    }
    if (action === "messages") return route.fulfill({ json: envelope(chat(id)) });
    if (action === "lead") return route.fulfill({ json: envelope({ doc: id === "c1" ? { id: "l1", name: "Priya Raman", phone: "+91 98200 11223", email: "priya@example.com", stage: "qualified", source: { name: "whatsapp" }, convertedAt: ago(120), conversionSource: "whatsapp_ai_agent" } : null }) });
    if (action === "follow-ups") return route.fulfill({ json: envelope({ docs: [{ id: "f1", title: "Demo call tomorrow 11 AM", dueAt: ahead(20), done: false, completedAt: null, assignee: { id: "1", name: "Aanya Sharma" }, entityType: "conversation", entityId: "c1", linked: false, createdAt: ago(1) }] }) });
    return route.fulfill({ json: envelope({ doc: conversations.find((c) => c.id === id) ?? {} }) });
  });
}

// ── Leads ───────────────────────────────────────────────────────────────────
export const leadRows = [
  ["Priya Raman", "Sunrise Dental", "whatsapp", "qualified", 0, 92, 8],
  ["Kabir Malhotra", "Urban Nest Realty", "instagram", "contacted", 1, 74, 26],
  ["Neha Kapoor", "FitLife Studio", "website", "new", 2, 61, 55],
  ["Rahul Verma", "Verma Motors", "whatsapp", "proposal", 0, 88, 140],
  ["Meera Iyer", "Bloom Skin Clinic", "website", "won", 1, 95, 300],
  ["Arjun Mehta", "Mehta Logistics", "facebook", "contacted", 2, 58, 420],
  ["Sneha Pillai", "Coastal Homes", "instagram", "follow_up", 0, 66, 600],
  ["Vikram Singh", "Singh & Co. CA", "whatsapp", "qualified", 1, 81, 900],
  ["Ananya Rao", "Northstar Studio", "website", "won", 2, 90, 1300],
  ["Dev Patel", "Patel Electronics", "google_ads", "lost", 0, 35, 1800],
].map(([name, company, source, stage, o, score, minutes], i) => ({
  id: `l${i + 1}`,
  name,
  company,
  email: `${String(name).split(" ")[0].toLowerCase()}@example.com`,
  phone: `+91 98${String(100000000 + i * 7654321).slice(0, 8)}`,
  stage,
  status: stage === "won" ? "converted" : stage === "lost" ? "closed" : "active",
  source: { name: source },
  assignedTo: owners[o as number].userId,
  owner: owner(o as number),
  score,
  tags: i % 3 === 0 ? ["hot"] : [],
  createdAt: ago(minutes as number),
  updatedAt: ago((minutes as number) / 2),
  nextFollowUp: i % 2 === 0 ? { id: `f${i}`, title: "Call back", dueAt: ahead(4 + i * 6), fromChat: i % 4 === 0, open: 1 } : null,
}));

export async function stubLeads(page: Page) {
  await stubTeam(page);
  await page.route(`${API}/api/account/${ACCOUNT}/leads`, (route) =>
    route.fulfill({
      json: envelope({
        docs: leadRows,
        pagination: { totalDocs: 248, totalPages: 25 },
        counts: { status: { active: 196, converted: 38, closed: 14 }, followUp: { overdue: 3, today: 7, week: 18 } },
        summary: { total: 248, byStatus: { active: 196, converted: 38, closed: 14 }, byStage: { new: 64, contacted: 46, follow_up: 12, qualified: 47, proposal: 27, won: 38, lost: 14 } },
      }),
    }),
  );
}

// ── Flow builder ────────────────────────────────────────────────────────────
export const node = (id: string, type: string, label: string, x: number, y: number, payload: unknown) => ({ id, type, position: { x, y }, data: { label, type, payload } });
export const NODES = [
  node("n1", "send_message", "Send Message", 0, 150, [{ id: "e1", type: "text", content: "Hi! 👋 Welcome to Sunrise Dental. How can we help?" }]),
  node("n2", "button", "Text Buttons", 380, 120, { type: "interactive", interactive: { type: "button", header: { type: "text", text: "" }, body: { text: "What would you like to do?" }, footer: { text: "" }, action: { buttons: [{ type: "reply", reply: { id: "b1", title: "Book appointment" } }, { type: "reply", reply: { id: "b2", title: "Pricing" } }, { type: "reply", reply: { id: "b3", title: "Talk to us" } }] } } }),
  node("n3", "add_tag", "Add Tag", 800, 0, { type: "add_tag", tag: { name: "appointment-request" } }),
  node("n5", "send_message", "Send Message", 800, 170, [{ id: "e2", type: "text", content: "Check-ups start at ₹499. Want to book one?" }]),
  node("n4", "handoff", "Request Intervention", 800, 440, { type: "handoff", handoff: { note: "Wants to talk to sales", reason: "", priority: "normal", customerMessage: "Connecting you to our team." } }),
];
export const EDGES = [
  { id: "x1", source: "n1", target: "n2" },
  { id: "x2", source: "n2", target: "n3", sourceHandle: "b1" },
  { id: "x4", source: "n2", target: "n5", sourceHandle: "b2" },
  { id: "x3", source: "n2", target: "n4", sourceHandle: "b3" },
];

export async function stubFlow(page: Page, flow: { name: string; nodes: unknown[]; edges: unknown[] } = { name: "Appointment booking", nodes: NODES, edges: EDGES }) {
  await withFeatures(page, { CHATBOTS: true, WHATSAPP_MESSAGING: true });
  await page.route(`${API}/api/chatflow/${ACCOUNT}/flow/f1`, (route) =>
    route.fulfill({ json: envelope({ doc: { id: "f1", status: "published", version: 4, updatedAt: ago(60), ...flow } }) }),
  );
}

// ── WhatsApp campaign report ────────────────────────────────────────────────
export const BROADCAST = `${API}/api/whatsapp/account/${ACCOUNT}/broadcast`;
export const CAMPAIGN = {
  id: "c1", name: "Diwali offer 2026", templateId: "t1", templateName: "diwali_offer", templateLanguage: "en", status: "COMPLETED", audience: { mode: "all" }, variables: [], excludeOptedOut: true,
  audienceCount: 12600, eligibleCount: 12480, excludedCount: 120, totalRecipients: 12480, sentCount: 12480, deliveredCount: 12230, readCount: 10110, repliedCount: 1747, failedCount: 250, optedOutCount: 9,
  createdAt: ago(3 * 1440), completedAt: ago(3 * 1440 - 60),
};
export const recipients = [
  ["Ananya Rao", "READ", true], ["Rohit Menon", "DELIVERED", false], ["Meera Iyer", "READ", false], ["Kabir Malhotra", "READ", true], ["Sneha Pillai", "DELIVERED", false], ["Vikram Singh", "READ", false],
].map(([name, status, replied], i) => ({ id: `r${i}`, name, phone: `9198123456${70 + i}`, status, readAt: status === "READ" ? ago(3 * 1440 - 20) : undefined, deliveredAt: ago(3 * 1440 - 5), repliedAt: replied ? ago(3 * 1440 - 15) : undefined, createdAt: ago(3 * 1440) }));

export async function stubCampaign(page: Page) {
  await withFeatures(page, { WHATSAPP_MESSAGING: true });
  await page.route(`${BROADCAST}/context`, (route) => route.fulfill({ json: envelope({ doc: { isConnected: true, verifiedName: "Sunrise Dental", displayPhoneNumber: "+91 80000 00000", messagingLimitLabel: "Tier 10K (10000/24 Hours)", remainingQuota: 10000, qualityRating: "GREEN" } }) }));
  await page.route(`${BROADCAST}/campaigns/c1/analytics`, (route) =>
    route.fulfill({
      json: envelope({
        doc: {
          campaign: CAMPAIGN,
          byStatus: [],
          funnel: { sent: 12480, delivered: 12230, read: 10110, replied: 1747 },
          failureReasons: [
            { group: "invalid_number", label: "Not on WhatsApp", hint: "The number isn't on WhatsApp, or is wrong.", retryable: false, count: 120 },
            { group: "opted_out", label: "Stopped marketing messages", hint: "The customer turned off marketing messages.", retryable: false, count: 60 },
            { group: "rate_limit", label: "Temporary failure", hint: "WhatsApp was busy. Retrying usually works.", retryable: true, count: 40 },
            { group: "media", label: "Image couldn't be sent", hint: "The header image link didn't load in time.", retryable: true, count: 30 },
          ],
          segments: { unread: 2120, failed: 90, no_reply: 8360 },
          cost: { rate: 0.78, currency: "INR", recipients: 12480, total: 9734.4 },
        },
      }),
    }),
  );
  await page.route(`${BROADCAST}/campaigns/c1/recipients?**`, (route) => route.fulfill({ json: envelope({ docs: recipients, pagination: { totalDocs: 12480, totalPages: 2080 } }) }));
}

// ── WhatsApp campaign: create ───────────────────────────────────────────────
export const WA_TEMPLATE = {
  id: "t1",
  name: "diwali_offer",
  language: "en",
  category: "MARKETING",
  status: "APPROVED",
  parameterFormat: "POSITIONAL",
  components: [
    { type: "HEADER", format: "IMAGE" },
    { type: "BODY", text: "Hi {{1}}, our Diwali check-up offer is here! 🪔 Get 20% off any treatment booked before {{2}}." },
    { type: "FOOTER", text: "Reply STOP to opt out" },
    { type: "BUTTONS", buttons: [{ type: "URL", text: "Book now", url: "https://sunrise.example/b/{{1}}" }, { type: "QUICK_REPLY", text: "Call me" }] },
  ],
  slots: [
    { key: "header:media", component: "header", kind: "media", name: "media", format: "IMAGE", label: "Header photo" },
    { key: "body:1", component: "body", kind: "text", name: "1", label: "Message {{1}}", example: "Priya" },
    { key: "body:2", component: "body", kind: "text", name: "2", label: "Message {{2}}", example: "5 November" },
    { key: "button:0", component: "button", kind: "url", name: "0", buttonIndex: 0, label: "Link ending for “Book now”", example: "diwali" },
  ],
};

export async function stubCampaignCreate(page: Page) {
  await stubCampaign(page);
  await page.route(`${BROADCAST}/templates`, (route) => route.fulfill({ json: envelope({ docs: [WA_TEMPLATE] }) }));
  await page.route(`${BROADCAST}/audiences/options`, (route) =>
    route.fulfill({ json: envelope({ doc: { withPhone: 12600, optedOut: 120, sources: [{ value: "website", count: 4200 }, { value: "whatsapp", count: 5100 }, { value: "instagram", count: 1900 }, { value: "import", count: 1400 }], tags: [{ value: "past-patients", count: 3800 }, { value: "vip", count: 240 }, { value: "whitening", count: 610 }] } }) }),
  );
  await page.route(`${BROADCAST}/audiences/preview`, (route) =>
    route.fulfill({ json: envelope({ doc: { audience: 4440, unique: 4410, eligible: 4362, excluded: 48, cost: { rate: 0.78, currency: "INR", recipients: 4362, total: 3402.36 } } }) }),
  );
}
