import type { Page, Route } from "@playwright/test";

import { ACCOUNT, API, envelope, stubApp } from "../../../e2e/support/app-stubs";

export { ACCOUNT, API, envelope };

/** Logs API calls nobody answered on purpose, to find what a screen still needs. */
export function logUnhandled(page: Page) {
  page.on("request", (req) => {
    if (process.env.GUIDE_DEBUG && req.url().startsWith(`${API}/api/`)) console.log(`[api] ${req.method()} ${req.url().replace(API, "")}`);
  });
}

const now = Date.now();
export const minutesAgo = (m: number) => new Date(now - m * 60_000).toISOString();
export const hoursFromNow = (h: number) => new Date(now + h * 3_600_000).toISOString();
export const daysAgo = (d: number) => new Date(now - d * 86_400_000).toISOString();

/* ------------------------------------------------------------------ Dashboard */

const series = (n: number, startDaysAgo: number, counts: number[]) =>
  Array.from({ length: n }, (_, i) => ({ date: daysAgo(startDaysAgo - i).slice(0, 10), count: counts[i % counts.length] }));

export const dashboard = {
  range: "30d",
  tz: "Asia/Kolkata",
  period: { start: daysAgo(30), end: daysAgo(0), previousStart: daysAgo(60) },
  kpis: {
    totalLeads: { value: 1248, change: 12.4 },
    newToday: { value: 18, change: 7.2 },
    openChats: { value: 42, change: null },
    avgResponseMs: { value: 138000, change: -8 },
    whatsappSent: { value: 8240, change: 14.2 },
    emailOpenRate: { value: 34.6, change: 2.1 },
    conversionRate: { value: 12.8, change: -1.4 },
    openPipeline: { value: 318, change: null },
  },
  leadsOverTime: { current: series(30, 29, [32, 41, 38, 52, 47, 60, 44, 39]), previous: series(30, 59, [28, 30, 35, 33, 41, 37, 30]) },
  leadsBySource: [
    ["whatsapp", "WhatsApp", 412],
    ["webform", "Web form", 238],
    ["chatbot", "Chatbot", 156],
    ["facebook", "Facebook", 134],
    ["google_ads", "Google Ads", 98],
    ["website", "Website", 87],
    ["instagram", "Instagram", 64],
    ["import", "Import", 40],
  ].map(([key, label, count], i) => ({ key, label, count, won: Math.round(Number(count) / (4 + i)) })),
  channels: [
    { platform: "whatsapp", open: 31, unread: 9, started: 412 },
    { platform: "chatbot", open: 8, unread: 2, started: 156 },
    { platform: "instagram", open: 3, unread: 0, started: 64 },
  ],
  funnel: [
    { key: "new", label: "New", count: 1248, share: 100, dropFromPrevious: null },
    { key: "contacted", label: "Contacted", count: 820, share: 65.7, dropFromPrevious: -34.3 },
    { key: "proposal", label: "Proposal", count: 410, share: 32.9, dropFromPrevious: -50 },
    { key: "negotiation", label: "Negotiation", count: 230, share: 18.4, dropFromPrevious: -43.9 },
    { key: "closed_won", label: "Closed Won", count: 160, share: 12.8, dropFromPrevious: -30.4 },
  ],
  busiestHours: {
    grid: Array.from({ length: 7 }, (_, d) => Array.from({ length: 12 }, (_, b) => (b > 3 && b < 10 ? ((d + 1) * (b + 2)) % 23 : b % 3))),
    total: 1900,
  },
  recentLeads: [
    { id: "l1", name: "Ananya Rao", source: "WhatsApp", sourceKey: "whatsapp", stage: "new", createdAt: minutesAgo(25) },
    { id: "l2", name: "Rohit Menon", source: "Web form", sourceKey: "webform", stage: "contacted", createdAt: minutesAgo(160) },
    { id: "l3", name: "Meera Iyer", source: "Google Ads", sourceKey: "google_ads", stage: "new", createdAt: minutesAgo(1300) },
  ],
  recentConversations: [
    { id: "c1", name: "Priya Raman", platform: "whatsapp", status: "open", unread: 2, lastMessage: "Can you share the pricing for the annual plan?", lastMessageFrom: "user", at: minutesAgo(3) },
    { id: "c2", name: "Arjun Patel", platform: "chatbot", status: "open", unread: 0, lastMessage: "Thanks!", lastMessageFrom: "me", at: minutesAgo(110) },
    { id: "c3", name: "Kavya Nair", platform: "instagram", status: "open", unread: 0, lastMessage: "", lastMessageType: "image", lastMessageFrom: "user", at: minutesAgo(900) },
  ],
  alerts: { waitingChats: 3, expiringWindows: 1, failedMessages: 0, overdueTasks: 2, dueTodayTasks: 1 },
  agents: [
    { id: "u2", name: "Kabir Singh", avatar: null, leads: 64, won: 24 },
    { id: "u3", name: "Neha Gupta", avatar: null, leads: 51, won: 18 },
    { id: "u4", name: "Rahul Das", avatar: null, leads: 38, won: 11 },
  ],
  generatedAt: new Date(now).toISOString(),
};

/* ------------------------------------------------------------------ Leads */

const stagesList = ["new", "contacted", "qualified", "proposal", "new", "contacted", "won", "new", "qualified", "contacted"];
const sourcesList = ["whatsapp", "Web form", "Google Ads", "instagram", "chatbot", "whatsapp", "Facebook", "Import", "whatsapp", "Web form"];
const owners = [
  { id: "u2", name: "Kabir Singh" },
  { id: "u3", name: "Neha Gupta" },
  null,
  { id: "u4", name: "Rahul Das" },
];
const leadNames = ["Priya Raman", "Rahul Verma", "Ananya Iyer", "Vikram Rao", "Sneha Kulkarni", "Arjun Mehta", "Kavya Nair", "Imran Sheikh", "Pooja Desai", "Rohit Menon"];
const followUps = [
  { title: "Send the price list", dueAt: hoursFromNow(-26), fromChat: true, open: 2 },
  { title: "Call back about the demo", dueAt: hoursFromNow(3) },
  { title: "Share the proposal", dueAt: hoursFromNow(50) },
  null,
  { title: "Confirm site visit", dueAt: hoursFromNow(5) },
  null,
  null,
  { title: "Check payment status", dueAt: hoursFromNow(80) },
  null,
  null,
];

export const LEADS = leadNames.map((name, i) => ({
  id: `l${i + 1}`,
  name,
  email: `${name.split(" ")[0].toLowerCase()}@example.com`,
  phone: `+9198${String(76543210 + i * 1111).slice(0, 8)}`,
  stage: stagesList[i],
  status: i % 4 === 3 ? "pending" : "active",
  source: { name: sourcesList[i] },
  owner: owners[i % owners.length],
  assignedTo: owners[i % owners.length]?.id ?? null,
  score: [82, 64, 71, 35, 58, 90, 77, 42, 66, 55][i],
  createdAt: daysAgo(i * 1.3 + 0.2),
  updatedAt: minutesAgo(30 + i * 70),
  lastActivityAt: minutesAgo(30 + i * 70),
  nextFollowUp: followUps[i] && { id: `t${i}`, fromChat: false, open: 1, ...followUps[i] },
}));

export const leadDetail = {
  id: "l1",
  accountId: ACCOUNT,
  name: "Priya Raman",
  email: "priya@example.com",
  phone: "+91 98200 11223",
  company: "Northstar Studio Pvt Ltd",
  title: "Head of Marketing",
  website: "northstar-studio.example",
  stage: "qualified",
  status: "active",
  source: { name: "WhatsApp" },
  assignedTo: { userId: "u2", firstName: "Kabir", lastName: "Singh", profilePicture: "" },
  tags: ["enterprise", "demo"],
  notes: [
    {
      activitySource: "phone_call",
      attachment: "",
      message: "Discussed pricing for the annual plan. They want a longer onboarding window for a team of forty.",
      createdBy: "u2",
      createdAt: daysAgo(1),
    },
    {
      activitySource: "note",
      attachment: "",
      message: "Came in from the Diwali WhatsApp campaign. Interested in the Growth plan.",
      createdBy: "u2",
      createdAt: daysAgo(2),
    },
  ],
  emails: [],
  aiSummary: {
    summary: "Priya is evaluating Kyra for a 40-person marketing team. Pricing and onboarding time are the main questions.",
    priority: "Hot",
    nextStep: "Send the annual plan quote and book a demo for Thursday.",
    needs: ["WhatsApp campaigns", "Shared inbox"],
    concerns: ["Onboarding time"],
  },
  meta: { location: { city: "Bengaluru", country: "India" } },
  createdAt: daysAgo(6),
  updatedAt: daysAgo(1),
};

export const stages = ["New", "Contacted", "Qualified", "Proposal", "Won", "Lost"].map((label, order) => ({
  _id: `s${order}`,
  id: `s${order}`,
  key: label.toLowerCase(),
  label,
  name: label,
  order,
}));

export const team = [
  { userId: "1", email: "aanya@northstar.example", userProfile: { firstName: "Aanya", lastName: "Sharma" } },
  { userId: "u2", email: "kabir@northstar.example", userProfile: { firstName: "Kabir", lastName: "Singh" } },
  { userId: "u3", email: "neha@northstar.example", userProfile: { firstName: "Neha", lastName: "Gupta" } },
  { userId: "u4", email: "rahul@northstar.example", userProfile: { firstName: "Rahul", lastName: "Das" } },
];

/* ------------------------------------------------------------------ Inbox */

export const conversations = [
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
    tags: ["pricing"],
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
    updatedAt: minutesAgo(140),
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
    updatedAt: minutesAgo(290),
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
    { messageId: `${id}-2`, conversationId: id, from: "bot", type: "text", body: { text: "Hello! Thanks for reaching out. How can we help today?" }, status: "read", createdAt: minutesAgo(59) },
    { messageId: `${id}-3`, conversationId: id, from: "user", type: "text", body: { text: "We're a team of 40. Which plan fits us?" }, createdAt: minutesAgo(20) },
    { messageId: `${id}-4`, conversationId: id, from: "me", type: "text", body: { text: "The Growth plan covers up to 12 seats per workspace. I'll send the details." }, status: "read", createdAt: minutesAgo(15) },
    { messageId: `${id}-5`, conversationId: id, from: "user", type: "text", body: { text: "Can you share the pricing for the annual plan?" }, createdAt: minutesAgo(3) },
  ],
  notes: [{ id: `${id}-n1`, conversationId: id, kind: "event", text: "Conversation assigned to Kabir Singh", createdAt: minutesAgo(30) }],
  hasMore: false,
  nextBefore: null,
});

export const waTemplates = [
  { id: "t1", name: "follow_up_pricing", status: "APPROVED", language: "en", category: "MARKETING", components: [{ type: "BODY", text: "Hi! Following up on your pricing question. Reply YES to get the brochure." }] },
  { id: "t2", name: "order_update", status: "APPROVED", language: "en", category: "UTILITY", components: [{ type: "BODY", text: "Your order is on its way." }] },
];

/* ------------------------------------------------------------------ Notifications */

const note = (id: string, eventKey: string, type: string, title: string, description: string, mins: number, isRead = false) => ({
  id,
  organizationId: "org1",
  type,
  eventKey,
  title,
  description,
  isRead,
  createdAt: minutesAgo(mins),
  updatedAt: minutesAgo(mins),
});

export const notifications = [
  note("n1", "lead.created", "new_lead", "New lead from WhatsApp", "Ananya Rao asked about the Growth plan.", 4),
  note("n2", "conversation.message_received", "message", "New message from Priya Raman", "Can you share the pricing for the annual plan?", 9),
  note("n3", "lead.assigned", "lead_assigned", "Lead assigned to you", "Rohit Menon (Web form) is now yours.", 55),
  note("n4", "email.campaign_completed", "campaign", "Campaign finished", "“December offer” reached 1,920 people. 41% opened.", 300, true),
  note("n5", "lead.followup_due", "follow_up", "Follow-up due", "Call back Rahul Verma about the demo.", 1500, true),
];

/* ------------------------------------------------------------------ Stubs */

/** Signed-in demo workspace with data for the dashboard, leads, inbox, notifications and search. */
export async function stubDemo(page: Page) {
  await prepare(page);
  await stubApp(page);
  await page.addInitScript(() => {
    localStorage.setItem("_kyra-theme-mode", JSON.stringify("light"));
    sessionStorage.setItem("kyra-detected-country", "IN");
  });

  await page.route(`${API}/api/account/${ACCOUNT}/dashboard**`, (r) => r.fulfill({ json: envelope({ doc: dashboard }) }));
  await page.route(`${API}/api/configuration**`, (r) => r.fulfill({ json: envelope({ doc: { values: stages } }) }));
  await page.route(`${API}/api/team**`, (r) => r.fulfill({ json: envelope({ docs: team }) }));
  await page.route(`${API}/api/notification**`, (r) =>
    r.fulfill({ json: envelope({ docs: notifications, total: notifications.length, page: 1, hasMore: false, unreadCount: 3, unreadByModule: { leads: 2, conversations: 1 } }) }),
  );
  await page.route(`${API}/api/account/${ACCOUNT}/search**`, (r) =>
    r.fulfill({
      json: envelope({
        doc: {
          leads: [{ _id: "l1", name: "Priya Raman", email: "priya@example.com", company: "Northstar Studio" }],
          contacts: [{ _id: "c1", name: "Priya Shah", phone: "+91 98765 43210" }],
        },
      }),
    }),
  );

  await page.route(`${API}/api/account/${ACCOUNT}/leads`, async (route) => {
    const body = (route.request().postDataJSON() ?? {}) as Record<string, unknown>;
    const docs = body.followUp === "overdue" ? LEADS.slice(0, 1) : LEADS;
    await route.fulfill({
      json: envelope({
        docs,
        pagination: { totalDocs: 248, totalPages: 25 },
        counts: { status: { active: 196, pending: 38, closed: 14 }, followUp: { overdue: 1, today: 2, week: 4 } },
        summary: { total: 248, byStatus: { active: 196, pending: 38, closed: 14 }, byStage: { new: 92, contacted: 71, qualified: 40, proposal: 22, won: 23 } },
      }),
    });
  });
  await page.route(`${API}/api/account/${ACCOUNT}/lead/l1/details`, (r) => r.fulfill({ json: envelope({ doc: leadDetail }) }));

  await page.route(`${API}/api/account/${ACCOUNT}/inbox/conversations**`, async (route: Route) => {
    const url = new URL(route.request().url());
    const parts = url.pathname.split("/conversations")[1].split("/").filter(Boolean);
    if (!parts.length) {
      const platform = url.searchParams.get("platform");
      const docs = conversations.filter((c) => !platform || c.platform === platform);
      return route.fulfill({
        json: envelope({
          docs,
          counts: { all: 5, channels: { whatsapp: 4, chatbot: 1 }, unread: 3, unassigned: 4, mine: 1, window: { active: 3, expiring: 2, expired: 1, within: 3 } },
          meta: { page: 1, limit: 30, totalDocs: docs.length, hasNextPage: false },
        }),
      });
    }
    const [id, action] = parts;
    if (action === "follow-ups")
      return route.fulfill({
        json: envelope({
          docs: [{ id: "f1", title: "Send the annual plan quote", dueAt: hoursFromNow(20), done: false, completedAt: null, assignee: { id: "u2", name: "Kabir Singh" }, entityType: "conversation", entityId: "c1", linked: false, createdAt: minutesAgo(10) }],
        }),
      });
    if (action === "lead")
      return route.fulfill({
        json: envelope({ doc: id === "c1" ? { id: "l1", name: "Priya Raman", phone: "+91 98200 11223", email: "priya@example.com", stage: "qualified", source: { name: "whatsapp" } } : null }),
      });
    if (action === "messages") return route.fulfill({ json: envelope(messages(id)) });
    if (action === "read") return route.fulfill({ json: envelope({ doc: {} }) });
    return route.fulfill({ json: envelope({ doc: conversations.find((c) => c.id === id) ?? null }) });
  });
  await page.route(`${API}/api/whatsapp/account/${ACCOUNT}/templates**`, (r) => r.fulfill({ json: envelope({ docs: waTemplates }) }));
}

/** Light mode, India as the detected country, and (with GUIDE_DEBUG=1) a log of API calls. */
export async function prepare(page: Page) {
  logUnhandled(page);
  // Only the app and Google Fonts load; any other outside request fails at once.
  await page.route((url) => !/^(127\.0\.0\.1|localhost|fonts\.googleapis\.com|fonts\.gstatic\.com)$/.test(url.hostname), (r) => r.abort());
  await page.addInitScript(() => {
    localStorage.setItem("_kyra-theme-mode", JSON.stringify("light"));
    localStorage.setItem("notification_prompt_seen", "true");
    sessionStorage.setItem("kyra-detected-country", "IN");
  });
}
