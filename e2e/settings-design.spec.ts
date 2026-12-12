import { expect, test, type Page } from "@playwright/test";

import { API, ACCOUNT, clippedContent, envelope, growToContent, stubApp } from "./support/app-stubs";

/**
 * Settings screens (Figma N10 / N11) in a real browser against a stubbed API, at desktop
 * and phone width, light and dark. Screenshots go to test-results/design-<page>-<size>.png
 * so they can be compared with design/n10 and design/n11. Fails if content is cut off.
 *
 * PW_CHANNEL=msedge runs on the installed Edge when Playwright's browser isn't downloaded.
 */
if (process.env.PW_CHANNEL) test.use({ channel: process.env.PW_CHANNEL });

const ev = (key: string, module: string, label: string, critical = false, sources: string[] = []) => ({
  key,
  module,
  label,
  description: `${label} alerts`,
  defaultChannels: ["in_app"],
  critical,
  supportedSources: sources,
  supportedFilters: sources.length ? ["sources"] : [],
  recipientStrategy: "owner",
  groupable: false,
});

const SOURCES = ["meta_ads", "google_ads", "website_form", "chatbot", "whatsapp", "instagram", "manual", "import", "api"];

const catalog = {
  modules: [
    { module: "leads", label: "Leads", events: [ev("lead.created", "leads", "New lead", false, SOURCES), ev("lead.assigned", "leads", "Lead assigned"), ev("lead.followup_due", "leads", "Follow-up due")] },
    { module: "conversations", label: "Chats", events: [ev("conversation.message_received", "conversations", "New message"), ev("chatbot.handoff", "conversations", "Chatbot handoff")] },
    { module: "campaigns", label: "Campaigns", events: [ev("email.campaign_completed", "campaigns", "Campaign completed")] },
    { module: "system", label: "System", events: [ev("system.whatsapp_disconnected", "system", "WhatsApp disconnected", true)] },
  ],
  channels: ["in_app", "email", "popup", "sound", "browser"],
  clientChannels: ["popup", "sound", "browser"],
  sources: SOURCES,
};

const settings = {
  organizationId: "org1",
  userId: "1",
  inAppEnabled: true,
  emailEnabled: true,
  emailMode: "instant",
  quietHours: { enabled: false, start: "22:00", end: "07:00", timezone: "Asia/Kolkata" },
  timezone: "Asia/Kolkata",
};

const preferences = [
  { eventKey: "lead.created", channel: "in_app", enabled: true, filters: { sources: ["whatsapp", "website_form", "chatbot", "meta_ads"] } },
  { eventKey: "lead.created", channel: "popup", enabled: true, filters: {} },
  { eventKey: "conversation.message_received", channel: "in_app", enabled: true, filters: {} },
];

/** The API returns every event × channel with defaults filled in. */
function fullPreferences() {
  const channels = ["in_app", "popup", "sound", "browser", "email"];
  return catalog.modules.flatMap((module) =>
    module.events.flatMap((event) =>
      channels.map((channel) => {
        const saved = preferences.find((item) => item.eventKey === event.key && item.channel === channel);
        return {
          organizationId: "org1",
          userId: "1",
          eventKey: event.key,
          channel,
          enabled: saved?.enabled ?? (event.critical && (channel === "in_app" || channel === "email")),
          filters: saved?.filters ?? {},
        };
      }),
    ),
  );
}

const member = (id: string, first: string, last: string, email: string, role: string, status = true) => ({
  id,
  userId: id,
  role: { id: `r-${role}`, name: role },
  userProfile: { firstName: first, lastName: last, profilePicture: "", phone: "" },
  email,
  status,
  createdAt: "2026-11-01T10:00:00.000Z",
  updatedAt: "2026-11-01T10:00:00.000Z",
  accounts: [{ accountId: ACCOUNT, roleId: `r-${role}`, name: "Northstar" }],
});

const team = [
  member("1", "Aanya", "Sharma", "aanya@northstar.example", "OWNER"),
  member("u2", "Kabir", "Singh", "kabir@northstar.example", "ADMIN"),
  member("u3", "Meera", "Iyer", "meera@northstar.example", "ACCOUNT_MANAGER"),
  member("u4", "Arjun", "Patel", "arjun@northstar.example", "SALES_AGENT", false),
];

const roles = [
  { id: "r-ADMIN", name: "ADMIN", organizationId: "org1", isSystemRole: true, level: 2 },
  { id: "r-ACCOUNT_MANAGER", name: "ACCOUNT_MANAGER", organizationId: "org1", isSystemRole: true, level: 3 },
  { id: "r-SALES_AGENT", name: "Sales agent", organizationId: "org1", isSystemRole: false, level: 4 },
];

const planLimits = (emails: number, seats: number, whatsapp: number) => ({
  teamMembers: seats,
  accounts: 3,
  chatbots: 5,
  webhooks: 5,
  leadsPerMonth: 5000,
  whatsappMessagesPerMonth: whatsapp,
  aiConversationsPerMonth: 1000,
  emailsPerMonth: emails,
});

const plans = [
  { id: "p-starter", code: "starter", name: "Starter", monthlyPrice: 999, yearlyPrice: 9990, limits: planLimits(2000, 2, 2000) },
  { id: "p-growth", code: "growth", name: "Growth", monthlyPrice: 2499, yearlyPrice: 24990, featured: true, limits: planLimits(10000, 12, 10000) },
  { id: "p-scale", code: "scale", name: "Scale", monthlyPrice: 5999, yearlyPrice: 59990, limits: planLimits(50000, -1, 50000) },
];

const subscription = {
  id: "s1",
  organizationId: "org1",
  plan: plans[1],
  status: "active",
  isTrial: false,
  isActive: true,
  isExpired: false,
  trial: { trialStartAt: null, trialEndAt: null, daysRemaining: 0 },
  billing: { interval: "monthly", currentPeriodStart: "2026-11-30T00:00:00.000Z", currentPeriodEnd: "2026-12-30T00:00:00.000Z", cancelAtPeriodEnd: false, canceledAt: null },
  features: { ACCOUNT_MANAGEMENT: true, CHATBOTS: true, WHATSAPP_MESSAGING: true, LEAD_MANAGEMENT: true, EMAIL_MARKETING: true },
  limits: plans[1].limits,
  usage: { teamMembers: 8, accounts: 1, chatbots: 2, webhooks: 1, leads: 1240, whatsappMessages: 6120, aiConversations: 0, emails: 8240 },
  addons: [],
  expirationPrompt: { shouldShow: false, shownAt: null, dismissedAt: null },
};

const payments = [
  { id: "pay1", planName: "Growth", interval: "monthly", amount: 2499, currency: "INR", status: "captured", paidAt: "2026-11-30T09:00:00.000Z", createdAt: "2026-11-30T09:00:00.000Z", razorpayPaymentId: "pay_Nk2x9" },
];

async function stubPages(page: Page) {
  await stubApp(page);
  await page.route(`${API}/api/team`, (route) => route.fulfill({ json: envelope({ docs: team }) }));
  await page.route(`${API}/api/roles`, (route) => route.fulfill({ json: envelope({ docs: roles }) }));
  await page.route(`${API}/api/roles/*/permissions`, (route) =>
    route.fulfill({ json: envelope({ docs: ["leads.view", "leads.create", "leads.edit", "contacts.view", "contacts.create", "chatbots.view", "liveChat.view", "liveChat.edit"] }) }),
  );
  await page.route(`${API}/api/subscription`, (route) => route.fulfill({ json: envelope({ doc: subscription }) }));
  await page.route(`${API}/api/subscription/plans`, (route) => route.fulfill({ json: envelope({ docs: plans }) }));
  await page.route(`${API}/api/subscription/payments`, (route) =>
    route.fulfill({ json: envelope({ docs: payments, summary: { currency: "INR", totalRevenue: 7497, thisMonthRevenue: 2499, capturedCount: 3 } }) }),
  );
  await page.route(`${API}/api/notification/catalog**`, (route) => route.fulfill({ json: envelope(catalog) }));
  await page.route(`${API}/api/notification/settings**`, (route) => route.fulfill({ json: envelope({ settings }) }));
  await page.route(`${API}/api/notification/preferences**`, (route) =>
    route.fulfill({ json: envelope({ preferences: fullPreferences() }) }),
  );
}

const PAGES = [
  { name: "notification-settings", path: "/dashboard/settings/notifications", ready: "Event preferences" },
  { name: "settings", path: "/dashboard/settings", ready: null },
  { name: "users", path: "/dashboard/settings/users", ready: null },
  { name: "roles", path: "/dashboard/settings/roles", ready: null },
  { name: "my-plan", path: "/dashboard/settings/my-plan", ready: "Usage this month" },
  { name: "subscription", path: "/dashboard/settings/subscription", ready: "Current plan" },
];

const SIZES = [
  { name: "desktop", width: 1440, height: 1000 },
  { name: "phone", width: 390, height: 844 },
];

for (const target of PAGES) {
  for (const size of SIZES) {
    test(`${target.name} at ${size.name} width`, async ({ page }) => {
      await page.setViewportSize({ width: size.width, height: size.height });
      await stubPages(page);
      await page.goto(target.path.replace(":accountId", ACCOUNT));
      await page.waitForLoadState("networkidle");
      if (target.ready) await expect(page.getByText(target.ready, { exact: true }).first()).toBeVisible({ timeout: 30_000 });
      else await page.waitForTimeout(1200);

      const clipped = await clippedContent(page);
      await growToContent(page, size.width);
      await page.screenshot({ path: `test-results/design-${target.name}-${size.name}.png` });
      await page.evaluate(() => document.documentElement.classList.add("dark"));
      await page.screenshot({ path: `test-results/design-${target.name}-${size.name}-dark.png` });

      expect.soft(clipped, clipped.join("\n")).toEqual([]);
    });
  }
}

test("my plan survives a subscription without billing data", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await stubApp(page);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/dashboard/settings/my-plan");
  await expect(page.getByRole("heading", { name: "Pro plan" })).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole("link", { name: "Manage plan" })).toBeVisible();
  expect(errors).toEqual([]);
});
