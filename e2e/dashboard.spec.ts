import { expect, test } from "@playwright/test";

import { ACCOUNT, API, clippedContent, envelope, growToContent, stubApp } from "./support/app-stubs";

/**
 * Dashboard home (Figma "N4 Dashboard") at phone, tablet and desktop widths against a
 * stubbed API: nothing may be cut off. Light and dark screenshots go to
 * test-results/dashboard-<size>(-dark).png. Run: npm run test:e2e -- e2e/dashboard.spec.ts
 */

if (process.env.PW_CHANNEL) test.use({ channel: process.env.PW_CHANNEL });

const days = (n: number, from: string, counts: number[]) =>
  Array.from({ length: n }, (_, i) => {
    const d = new Date(from);
    d.setUTCDate(d.getUTCDate() + i);
    return { date: d.toISOString().slice(0, 10), count: counts[i % counts.length] };
  });

const dashboard = {
  range: "30d",
  tz: "Asia/Kolkata",
  period: { start: "2026-11-09T18:30:00.000Z", end: "2026-12-09T06:00:00.000Z", previousStart: "2026-10-10T18:30:00.000Z" },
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
  leadsOverTime: {
    current: days(30, "2026-11-10", [32, 41, 38, 52, 47, 60, 44, 39]),
    previous: days(30, "2026-10-11", [28, 30, 35, 33, 41, 37, 30]),
  },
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
    { id: "l1", name: "Ananya Rao Venkataraman", source: "WhatsApp", sourceKey: "whatsapp", stage: "new", createdAt: "2026-12-09T05:40:00.000Z" },
    { id: "l2", name: "Rohit Menon", source: "Web form", sourceKey: "webform", stage: "contacted", createdAt: "2026-12-09T03:10:00.000Z" },
    { id: "l3", name: "Meera Iyer", source: "Google Ads", sourceKey: "google_ads", stage: "new", createdAt: "2026-12-08T11:00:00.000Z" },
  ],
  recentConversations: [
    { id: "c1", name: "Meera Iyer", platform: "whatsapp", status: "open", unread: 2, lastMessage: "Can we book a demo for Thursday afternoon with the whole team?", lastMessageFrom: "user", at: "2026-12-09T05:50:00.000Z" },
    { id: "c2", name: "Arjun Patel", platform: "chatbot", status: "open", unread: 0, lastMessage: "Thanks!", lastMessageFrom: "me", at: "2026-12-09T04:00:00.000Z" },
    { id: "c3", phone: "+91 98765 43210", platform: "instagram", status: "open", unread: 0, lastMessage: "", lastMessageType: "image", lastMessageFrom: "user", at: "2026-12-08T10:00:00.000Z" },
  ],
  leadOrigins: {
    total: 1248,
    tracked: 836,
    channels: [
      { key: "organic_social", count: 402, won: 51 },
      { key: "google_ads", count: 268, won: 44 },
      { key: "meta_ads", count: 190, won: 22 },
      { key: "organic_search", count: 141, won: 19 },
      { key: "direct", count: 98, won: 9 },
      { key: "ai_assistant", count: 36, won: 6 },
      { key: "untracked", count: 113, won: 9 },
    ],
    places: [
      { city: "Kolkata", region: "West Bengal", country: "India", countryCode: "IN", count: 214 },
      { city: "Mumbai", region: "Maharashtra", country: "India", countryCode: "IN", count: 176 },
      { city: "Bengaluru", region: "Karnataka", country: "India", countryCode: "IN", count: 133 },
      { city: "New Delhi", region: "Delhi", country: "India", countryCode: "IN", count: 98 },
      { city: "Dubai", region: "Dubai", country: "United Arab Emirates", countryCode: "AE", count: 41 },
    ],
    regions: [
      { region: "West Bengal", country: "India", countryCode: "IN", count: 251 },
      { region: "Maharashtra", country: "India", countryCode: "IN", count: 203 },
    ],
    countries: [
      { country: "India", countryCode: "IN", count: 770 },
      { country: "United Arab Emirates", countryCode: "AE", count: 44 },
      { country: "United Kingdom", countryCode: "GB", count: 22 },
    ],
    devices: [
      { key: "mobile", count: 612 },
      { key: "desktop", count: 201 },
      { key: "tablet", count: 23 },
    ],
    pages: [
      { host: "arohapalms.com", path: "/contact-us", count: 318 },
      { host: "arohapalms.com", path: "/", count: 221 },
      { host: "arohapalms.com", path: "/mandrem/villa-magnifica", count: 97 },
    ],
    campaigns: [
      { campaign: "goa-winter-villas", source: "google", medium: "cpc", count: 188 },
      { campaign: "reels-december", source: "instagram", medium: "paid_social", count: 102 },
    ],
  },
  alerts: { waitingChats: 3, expiringWindows: 1, failedMessages: 0, overdueTasks: 2, dueTodayTasks: 0 },
  agents: [
    { id: "u1", name: "Aanya Sharma", avatar: null, leads: 64, won: 24 },
    { id: "u2", name: "Kabir Singh", avatar: null, leads: 51, won: 18 },
  ],
  generatedAt: "2026-12-09T06:00:00.000Z",
};

for (const size of [
  { name: "phone", width: 360, height: 800 },
  { name: "phone-390", width: 390, height: 844 },
  { name: "tablet", width: 834, height: 1112 },
  { name: "desktop", width: 1440, height: 1000 },
  { name: "wide", width: 2256, height: 1200 },
]) {
  test(`dashboard fits the ${size.name} screen (${size.width}px)`, async ({ page }) => {
    await page.setViewportSize({ width: size.width, height: size.height });
    await stubApp(page);
    await page.route(`${API}/api/account/${ACCOUNT}/dashboard**`, (route) => route.fulfill({ json: envelope({ doc: dashboard }) }));
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));

    await page.goto(`/dashboard/account/${ACCOUNT}`);
    await expect(page.getByRole("heading", { level: 1, name: "Dashboard" })).toBeVisible({ timeout: 30_000 });
    await expect(page.getByText("1,248").first()).toBeVisible();
    await expect(page.getByText("2m 18s")).toBeVisible();
    await expect(page.getByRole("region", { name: "Busiest hours" })).toBeVisible();
    await expect(page.getByRole("region", { name: "Lead locations" }).getByText("Kolkata")).toBeVisible();

    await growToContent(page, size.width);
    const clipped = await clippedContent(page);
    await page.screenshot({ path: `test-results/dashboard-${size.name}.png` });
    // The lead-origin row (channels, places, devices and pages) on its own, to check up close.
    const origins = page.getByRole("region", { name: "Lead locations" }).locator("..");
    await origins.screenshot({ path: `test-results/dashboard-origins-${size.name}.png` });
    await page.evaluate(() => document.documentElement.classList.add("dark"));
    await page.waitForTimeout(400);
    await page.screenshot({ path: `test-results/dashboard-${size.name}-dark.png` });
    await origins.screenshot({ path: `test-results/dashboard-origins-${size.name}-dark.png` });

    expect(errors).toEqual([]);
    expect.soft(clipped, clipped.join("\n")).toEqual([]);
  });
}

test("range switch asks the API for that range and keeps it in the address", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await stubApp(page);
  const ranges: string[] = [];
  await page.route(`${API}/api/account/${ACCOUNT}/dashboard**`, (route) => {
    ranges.push(new URL(route.request().url()).searchParams.get("range") || "");
    return route.fulfill({ json: envelope({ doc: dashboard }) });
  });
  await page.goto(`/dashboard/account/${ACCOUNT}`);
  await expect(page.getByRole("heading", { level: 1, name: "Dashboard" })).toBeVisible({ timeout: 30_000 });
  await page.getByRole("radio", { name: "Last 7 days" }).click();
  await expect(page).toHaveURL(/range=7d/);
  await expect.poll(() => ranges.at(-1)).toBe("7d");
  expect(ranges[0]).toBe("30d");
});

/** The calendar must stay fully on screen, wherever its button is. */
async function expectCalendarOnScreen(page: import("@playwright/test").Page) {
  const panel = page.locator("[data-slot=popover-content]");
  await expect(panel).toBeVisible();
  await page.waitForTimeout(250); // open animation
  const box = (await panel.boundingBox())!;
  const view = page.viewportSize()!;
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.y + box.height).toBeLessThanOrEqual(view.height + 1);
  expect(box.x + box.width).toBeLessThanOrEqual(view.width + 1);
  await expect(page.getByRole("button", { name: "Apply" })).toBeInViewport();
}

for (const size of [
  { name: "short", width: 1280, height: 560 },
  { name: "phone", width: 390, height: 700 },
]) {
  test(`calendar stays on screen (${size.name} ${size.width}x${size.height}) and applies a custom range`, async ({ page }) => {
    await page.setViewportSize(size);
    await stubApp(page);
    const urls: string[] = [];
    await page.route(`${API}/api/account/${ACCOUNT}/dashboard**`, (route) => {
      urls.push(route.request().url());
      return route.fulfill({ json: envelope({ doc: dashboard }) });
    });
    await page.goto(`/dashboard/account/${ACCOUNT}`);
    await expect(page.getByRole("heading", { level: 1, name: "Dashboard" })).toBeVisible({ timeout: 30_000 });

    // Push the button towards the bottom of the screen first, where a naive popover would spill.
    const trigger = page.getByRole("button", { name: /Dashboard dates/ });
    await trigger.evaluate((el) => {
      const main = el.closest("[data-kyra-content]")?.parentElement;
      (el as HTMLElement).style.marginTop = `${Math.max(0, window.innerHeight - 140 - el.getBoundingClientRect().top)}px`;
      void main;
    });
    await trigger.click();
    await expectCalendarOnScreen(page);
    await page.screenshot({ path: `test-results/calendar-${size.name}.png` });
    await page.evaluate(() => document.documentElement.classList.add("dark"));
    await page.waitForTimeout(400); // let colour transitions finish
    await page.screenshot({ path: `test-results/calendar-${size.name}-dark.png` });
    await page.evaluate(() => document.documentElement.classList.remove("dark"));

    const start = page.getByLabel("Start date");
    await start.fill("1 Nov 2026");
    await start.press("Enter");
    const end = page.getByLabel("End date");
    await end.fill("15/11/2026");
    await end.press("Enter");
    await page.getByRole("button", { name: "Apply" }).click();
    await expect(page).toHaveURL(/range=custom&from=2026-11-01&to=2026-11-15/);
    await expect.poll(() => urls.at(-1) ?? "").toContain("from=2026-11-01");
    await expect(page.getByRole("button", { name: /Dashboard dates: 1 – 15 Nov 2026/ })).toBeVisible();
  });
}

test("huge numbers stay short on a 360px phone (lakh / crore)", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.addInitScript(() => sessionStorage.setItem("kyra-detected-country", "IN"));
  await stubApp(page);
  const big = structuredClone(dashboard);
  big.kpis.totalLeads.value = 34_56_78_901; // ~34.6 crore
  big.kpis.newToday.value = 1_24_800;
  big.kpis.openChats.value = 9_87_65_432;
  big.kpis.whatsappSent.value = 2_100_000_000;
  big.kpis.openPipeline.value = 12_34_56_789;
  await page.route(`${API}/api/account/${ACCOUNT}/dashboard**`, (route) => route.fulfill({ json: envelope({ doc: big }) }));
  await page.goto(`/dashboard/account/${ACCOUNT}`);
  await expect(page.getByRole("heading", { level: 1, name: "Dashboard" })).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText("34.6Cr").first()).toBeVisible();
  await expect(page.getByText("+1.2L")).toBeVisible();
  await expect(page.getByTitle("Total leads: 34,56,78,901")).toBeVisible();
  // No KPI number is cut off inside its card.
  const cut = await page.locator("[aria-label='Key numbers'] p[title], [aria-label='Key numbers'] p.tabular-nums").evaluateAll((els) =>
    els.filter((el) => el.scrollWidth > el.clientWidth + 1).map((el) => el.textContent),
  );
  expect(cut).toEqual([]);
  await growToContent(page, 360);
  await page.screenshot({ path: "test-results/dashboard-big-numbers-phone.png" });
});
