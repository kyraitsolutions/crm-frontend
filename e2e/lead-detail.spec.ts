import { expect, test, type Page } from "@playwright/test";

/**
 * Lead details at phone, tablet and desktop widths against a stubbed API: nothing may
 * spill past the viewport sideways. Screenshots land in test-results/lead-detail-*.png.
 */

// PW_CHANNEL=msedge (or chrome) runs on an installed browser when Playwright's own isn't downloaded.
if (process.env.PW_CHANNEL) test.use({ channel: process.env.PW_CHANNEL });

const ACCOUNT = "acc1";
const API = "http://localhost:3000";

const user = {
  id: 1,
  email: "e2e@kyra.test",
  firstName: "E2E",
  lastName: "User",
  profilePicture: "",
  createdAt: "",
  updatedAt: "",
  onboarding: true,
  role: { name: "ADMIN", level: 1 },
  organization: { id: "org1", name: "Kyra" },
  userProfile: { firstName: "E2E", lastName: "User", organizationName: "Kyra", accountType: "paid", profilePicture: "" },
  account: { id: ACCOUNT },
  subscription: { planId: "p", startedAt: new Date(), expiresAt: new Date() },
  permissions: ["*"],
};

const lead = {
  id: "l1",
  accountId: ACCOUNT,
  name: "Ananya Rao Venkataraman",
  email: "ananya.venkataraman@northstar-studio.example",
  phone: "+91 98765 43210",
  company: "Northstar Studio Private Limited",
  title: "Head of Marketing",
  website: "northstar-studio.example",
  stage: "qualified",
  status: "active",
  source: { name: "Web form" },
  assignedTo: { userId: "u1", firstName: "E2E", profilePicture: "" },
  tags: ["enterprise", "demo"],
  notes: [
    {
      activitySource: "phone_call",
      attachment: "",
      message: "Discussed pricing for the annual plan and a longer onboarding window for their team of forty.",
      createdBy: "1",
      createdAt: "2026-12-07T10:00:00.000Z",
    },
  ],
  emails: [],
  meta: {
    ip: "49.37.10.2",
    userAgent: "Mozilla/5.0 (Linux; Android 10; K; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/159.0.0.0 Mobile Safari/537.36 Instagram 460.0.0.45.74 Android (37/17; 480dpi; 1216x2640; vivo; V2503; V2503; mt6989; en_US; 1144793742; IABMV/1)",
    location: { city: "Kolkata", region: "West Bengal", country: "India", countryCode: "IN", timezone: "Asia/Kolkata", isp: "Reliance Jio Infocomm Limited" },
    device: { type: "mobile", os: "Android", osVersion: "17", brand: "vivo", model: "V2503", inApp: "Instagram", browser: "Android WebView" },
    page: { url: "https://arohapalms.com/contact-us/", host: "arohapalms.com", path: "/contact-us", landingPage: "https://arohapalms.com/mandrem/villa-magnifica/?utm_source=instagram&utm_medium=social&utm_campaign=reels-december", referrer: "https://l.instagram.com/" },
    attribution: { channel: "organic_social", source: "instagram", medium: "social", campaign: "reels-december" },
    visitor: { firstVisitAt: "2026-12-28T09:12:00.000Z", visits: 2, pagesViewed: 6, language: "en-US", timezone: "Asia/Kolkata", screen: "412x915" },
  },
  createdAt: "2026-12-01T10:00:00.000Z",
  updatedAt: "2026-12-07T10:00:00.000Z",
};

const stages = ["New", "Contacted", "Qualified", "Proposal", "Won", "Lost"].map((label, order) => ({
  _id: `s${order}`,
  key: label.toLowerCase(),
  label,
  order,
}));

const envelope = (result: unknown) => ({ success: true, responseStatusCode: 200, responseMessage: "ok", result });

async function setup(page: Page) {
  const cookie = (name: string, value: string) => ({
    name,
    value: encodeURIComponent(JSON.stringify(value)),
    domain: "127.0.0.1",
    path: "/",
  });
  await page.context().addCookies([
    cookie("_pre_app_au_t*h_t/o*ke*n-pmn", "e2e-token"),
    cookie("_pre-app-account-xd-uid-pmn", ACCOUNT),
    cookie("_pre-app-account-xd-nm-pmn", "E2E"),
  ]);
  await page.addInitScript(() => localStorage.setItem("notification_prompt_seen", "true"));

  await page.route(`${API}/api/**`, (route) => route.fulfill({ json: envelope({ doc: {}, docs: [] }) }));
  await page.route(`${API}/api/auth/me**`, (route) => route.fulfill({ json: envelope(user) }));
  await page.route(`${API}/api/account`, (route) =>
    route.fulfill({ json: envelope({ docs: [{ id: ACCOUNT, accountName: "E2E" }] }) }),
  );
  await page.route(`${API}/api/account/${ACCOUNT}/access`, (route) =>
    route.fulfill({ json: envelope({ doc: { accountId: ACCOUNT, role: "ADMIN", permissions: ["*"] } }) }),
  );
  await page.route(`${API}/api/subscription`, (route) =>
    route.fulfill({
      json: envelope({
        doc: {
          isExpired: false,
          isActive: true,
          isTrial: false,
          features: {},
          limits: {},
          usage: {},
          plan: { name: "Pro" },
          trial: { daysRemaining: 0 },
          expirationPrompt: { shouldShow: false },
        },
      }),
    }),
  );
  await page.route(`${API}/api/account/${ACCOUNT}/lead/l1/details`, (route) => route.fulfill({ json: envelope({ doc: lead }) }));
  await page.route(`${API}/api/configuration**`, (route) => route.fulfill({ json: envelope({ doc: { values: stages } }) }));
  await page.route(`${API}/api/team**`, (route) =>
    route.fulfill({
      json: envelope({
        docs: [{ userId: "u1", email: "e2e@kyra.test", userProfile: { firstName: "E2E", lastName: "User" } }],
      }),
    }),
  );
}

for (const viewport of [
  { name: "phone", width: 360, height: 800 },
  { name: "phone-390", width: 390, height: 844 },
  { name: "tablet", width: 834, height: 1112 },
  { name: "desktop", width: 1440, height: 1000 },
]) {
  test(`lead details fit the ${viewport.name} screen (${viewport.width}px)`, async ({ page }) => {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await setup(page);
    await page.goto(`/dashboard/account/${ACCOUNT}/leads/l1/lead-details`);
    await expect(page.getByRole("heading", { level: 1, name: lead.name })).toBeVisible({ timeout: 30_000 });
    if (viewport.width < 640) {
      await expect(page.getByRole("combobox", { name: "Change stage" })).toBeVisible();
      // The phone action bar stays pinned to the bottom of the screen (Figma "Bottom action bar").
      const bar = page.getByRole("group", { name: "Quick actions" });
      await expect(bar).toBeInViewport();
      await page.screenshot({ path: `test-results/lead-detail-${viewport.name}-screen.png` });
    }
    else await expect(page.getByRole("list", { name: "Lead stage" })).toBeVisible();

    // "Where they came from": the visitor behind the lead, read from its tracking.
    const source = page.getByRole("region", { name: "Where they came from" });
    await source.scrollIntoViewIfNeeded();
    await expect(source.getByText("Kolkata, West Bengal, India")).toBeVisible();
    await source.screenshot({ path: `test-results/lead-source-${viewport.name}.png` });
    await page.evaluate(() => document.documentElement.classList.add("dark"));
    await source.screenshot({ path: `test-results/lead-source-${viewport.name}-dark.png` });
    await page.evaluate(() => document.documentElement.classList.remove("dark"));

    // Content that is cut off: wider than the screen, or poking out of an ancestor that
    // hides overflow. Content inside a horizontal scroller (overflow auto/scroll) is fine.
    const overflow = await page.evaluate(() => {
      const width = document.documentElement.clientWidth;
      const out: string[] = [];
      for (const el of Array.from(document.querySelectorAll<HTMLElement>("[data-kyra-content] *"))) {
        // Icons are checked through their <svg>; SVG children clip to the icon box and would hide the scroller above it.
        if (!(el instanceof HTMLElement)) continue;
        const box = el.getBoundingClientRect();
        if (!box.width || !box.height) continue;
        let limit = width;
        let parent = el.parentElement;
        let scrolls = false;
        while (parent) {
          const style = getComputedStyle(parent);
          if (/(auto|scroll)/.test(style.overflowX)) {
            scrolls = true;
            break;
          }
          if (/(hidden|clip)/.test(style.overflowX)) {
            limit = Math.min(limit, parent.getBoundingClientRect().right);
            break;
          }
          parent = parent.parentElement;
        }
        if (scrolls) continue;
        if (box.right > limit + 1) {
          out.push(`${el.tagName.toLowerCase()}.${String(el.className).slice(0, 70)} "${(el.textContent || "").trim().slice(0, 30)}" → ${Math.round(box.right)}px > ${Math.round(limit)}px`);
        }
      }
      return { width, scrollWidth: document.documentElement.scrollWidth, out: out.slice(0, 15) };
    });
    // The app scrolls inside <main>; let it grow so the screenshot shows the whole page.
    await page.evaluate(() => {
      const grow = (el: HTMLElement) => {
        el.style.setProperty("height", "auto", "important");
        el.style.setProperty("max-height", "none", "important");
        el.style.setProperty("overflow-y", "visible", "important");
      };
      [document.documentElement, document.body, document.getElementById("root")].forEach((el) => el && grow(el));
      for (const el of Array.from(document.querySelectorAll<HTMLElement>("#root *"))) {
        const style = getComputedStyle(el);
        const fixedHeight = el.scrollHeight > el.clientHeight + 1 || /(auto|scroll|hidden)/.test(style.overflowY);
        if (fixedHeight && el.contains(document.querySelector("h1"))) grow(el);
      }
    });
    await page.screenshot({ path: `test-results/lead-detail-${viewport.name}.png`, fullPage: true });
    await page.evaluate(() => document.documentElement.classList.add("dark"));
    await page.screenshot({ path: `test-results/lead-detail-${viewport.name}-dark.png`, fullPage: true });

    expect(overflow.out, JSON.stringify(overflow, null, 2)).toEqual([]);
    expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.width);
  });
}

// Tags sit under the lead's name; the editor opens in a portal and stays on screen.
for (const viewport of [
  { name: "phone", width: 360, height: 800 },
  { name: "desktop", width: 1440, height: 900 },
]) {
  test(`tags editor stays on the ${viewport.name} screen (${viewport.width}px)`, async ({ page }) => {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await setup(page);
    await page.goto(`/dashboard/account/${ACCOUNT}/leads/l1/lead-details`);
    const header = page.locator("header").filter({ has: page.getByRole("heading", { level: 1, name: lead.name }) });
    await expect(header.getByRole("list", { name: "Tags" })).toContainText("enterprise");
    await expect(page.getByRole("heading", { name: "Tags", exact: true })).toHaveCount(0);

    await header.getByRole("button", { name: "Edit tags" }).click();
    const dialog = page.getByRole("dialog", { name: "Edit tags" });
    await expect(dialog).toBeVisible();
    await dialog.getByRole("textbox", { name: "New tag" }).fill("site visit");
    await dialog.getByRole("textbox", { name: "New tag" }).press("Enter");
    await expect(dialog.getByRole("list", { name: "Tags on this record" })).toContainText("site visit");

    // Let the open animation finish so the size and the screenshot are the settled ones.
    await dialog.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
    const box = (await dialog.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(viewport.width);
    expect(box.y + box.height).toBeLessThanOrEqual(viewport.height);

    await page.screenshot({ path: `test-results/lead-tags-${viewport.name}.png` });
    await page.evaluate(() => document.documentElement.classList.add("dark"));
    await page.waitForTimeout(200);
    await page.screenshot({ path: `test-results/lead-tags-${viewport.name}-dark.png` });
  });
}
