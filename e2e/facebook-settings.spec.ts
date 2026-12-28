import { expect, test, type Page } from "@playwright/test";
import { ACCOUNT, API, clippedContent, envelope, growToContent, stubApp } from "./support/app-stubs";

// Settings › Facebook: connect page, overview (Figma "Meta Overview"), Page & connection and the
// Page screens at desktop / tablet / phone, light + dark. Screenshots: test-results/facebook-*.png

const BASE = "/dashboard/settings/facebook";
const META = `${API}/api/integration/meta/${ACCOUNT}`;

const PAGES = [
  {
    id: "1042339876",
    name: "Studio North Interiors",
    username: "studionorth",
    category: "Interior design studio",
    link: "https://www.facebook.com/studionorth",
    picture: null,
    about: "Homes and offices designed in Pune since 2014.",
    webhookSubscribed: true,
    instagram: { id: "1784", username: "studionorth.in", name: "Studio North", profilePictureUrl: null },
  },
  { id: "1042339877", name: "Kyra Partners", username: null, category: "Consulting agency", link: null, picture: null, webhookSubscribed: false },
  { id: "1042339878", name: "Studio North Events", username: null, category: "Event planner", link: null, picture: null, webhookSubscribed: true },
];

const INTEGRATION = {
  id: "int-fb",
  provider: "facebook",
  connected: true,
  data: { integrationId: "int-fb", facebookPages: PAGES, activePageId: PAGES[0].id, isConnected: true, webhookSubscribed: true, onboardingCompleted: true, connectedAt: "2026-09-14T10:00:00.000Z" },
};

const DAYS = Array.from({ length: 30 }, (_, i) => ({ date: new Date(Date.UTC(2026, 10, 21 + i)).toISOString().slice(0, 10), leads: [3, 5, 2, 6, 4, 7, 1, 4, 8, 5][i % 10] }));

const OVERVIEW = {
  checkedAt: new Date().toISOString(),
  period: 30,
  timezone: "Asia/Kolkata",
  pages: [
    { ...PAGES[0], active: true, leads: 98 },
    { ...PAGES[1], active: false, instagram: null, leads: 22 },
    { ...PAGES[2], active: false, instagram: null, leads: 14 },
  ],
  leads: { current: 134, previous: 128, change: 4.7, daily: DAYS, unassigned: 0 },
  forms: {
    activePageId: PAGES[0].id,
    total: 8,
    active: 6,
    items: [
      { id: "f1", name: "Request a demo", status: "ACTIVE", metaLeads: 412, leads: 74, createdTime: "2026-06-02T00:00:00.000Z" },
      { id: "f2", name: "Product inquiry", status: "ACTIVE", metaLeads: 160, leads: 38, createdTime: "2026-07-12T00:00:00.000Z" },
      { id: "f3", name: "Spring launch", status: "ARCHIVED", metaLeads: 96, leads: 22, createdTime: "2026-03-01T00:00:00.000Z" },
    ],
    warning: null,
  },
  recent: [
    { id: "l1", name: "Riya Kapoor", email: "riya@example.com", pageName: "Studio North Interiors", formName: "Request a demo", createdAt: new Date(Date.now() - 12 * 60_000).toISOString() },
    { id: "l2", name: "Arjun Mehta", email: "arjun@example.com", pageName: "Kyra Partners", formName: "Product inquiry", createdAt: new Date(Date.now() - 3 * 3600_000).toISOString() },
    { id: "l3", name: "Sana Iqbal", email: "sana@example.com", pageName: "Studio North Interiors", formName: "Request a demo", createdAt: new Date(Date.now() - 26 * 3600_000).toISOString() },
  ],
};

const FORMS = OVERVIEW.forms.items.map((f) => ({
  id: f.id,
  name: f.name,
  status: f.status,
  leadsCount: f.metaLeads,
  createdTime: f.createdTime,
  questions: [{ key: "full_name", label: "Full name" }, { key: "email", label: "Email" }, { key: "phone_number", label: "Phone number" }, { key: "city", label: "City" }, { key: "budget", label: "Budget" }],
}));

const LEADS = [
  { _id: "l1", name: "Riya Kapoor", email: "riya@example.com", phone: "+91 98200 11223", stage: "new", source: { formId: "f1", createdTime: "2026-12-20T09:40:00.000Z" } },
  { _id: "l2", name: "Arjun Mehta", email: "arjun@example.com", phone: "+91 98200 44556", stage: "contacted", source: { formId: "f2", createdTime: "2026-12-20T06:10:00.000Z" } },
  { _id: "l3", name: "Sana Iqbal", email: "sana@example.com", phone: "+91 98200 77889", stage: "qualified", source: { formId: "gone-form", createdTime: "2026-12-19T07:00:00.000Z" } },
];

const POSTS = [
  { id: "p1", message: "Our new Koregaon Park studio is open. Drop by this weekend for a free layout consultation.", createdTime: "2026-12-18T10:00:00.000Z", permalink: "https://facebook.com/1", picture: null, likes: 182, comments: 24, shares: 9 },
  { id: "p2", message: "Before and after: a 2BHK in Baner, finished in six weeks.", createdTime: "2026-12-12T10:00:00.000Z", permalink: "https://facebook.com/2", picture: null, likes: 96, comments: 11, shares: 4 },
  { id: "p3", story: "Studio North Interiors updated their cover photo.", createdTime: "2026-12-02T10:00:00.000Z", permalink: null, picture: null, likes: 40, comments: 2, shares: 0 },
];

const list = (docs: unknown[]) => envelope({ docs, warning: null, pagination: { page: 1, limit: 20, totalDocs: docs.length, totalPages: 1, hasNextPage: false, hasPrevPage: false } });

const COMMENTS = [
  { id: "p1_c1", message: "Do you also design small offices? We need a 600 sq ft space done.", createdTime: "2026-12-19T09:12:00.000Z", author: { id: "u1", name: "Neha Sharma", picture: null }, fromPage: false, likes: 2, replies: 1, isHidden: false, canHide: true, canRemove: true, canReply: true, permalink: "https://facebook.com/c1", attachment: null },
  { id: "p1_c2", message: "Love the colour palette in the reception!", createdTime: "2026-12-18T16:40:00.000Z", author: { id: "u2", name: "Karan Patel", picture: null }, fromPage: false, likes: 5, replies: 0, isHidden: false, canHide: true, canRemove: true, canReply: true, permalink: null, attachment: null },
  { id: "p1_c3", message: "Cheap followers here >>> bit.ly/xyz", createdTime: "2026-12-18T11:05:00.000Z", author: { id: "u3", name: "Promo Bot", picture: null }, fromPage: false, likes: 0, replies: 0, isHidden: true, canHide: true, canRemove: true, canReply: true, permalink: null, attachment: null },
];
const PERMISSIONS_CHECK = {
  checkedAt: "2026-12-28T10:00:00.000Z",
  tokenValid: true,
  expiresAt: null,
  pageId: PAGES[0].id,
  pageName: PAGES[0].name,
  pageTasks: ["ANALYZE", "MODERATE", "CREATE_CONTENT", "ADVERTISE"],
  granted: ["pages_show_list", "pages_manage_metadata", "pages_read_engagement", "read_insights", "leads_retrieval", "business_management"],
  items: [
    ["pages_show_list", "List and connect your Pages", "page"],
    ["pages_manage_metadata", "Live updates for leads, messages and comments", "page"],
    ["pages_read_engagement", "Posts with reactions, comments and shares", "page"],
    ["pages_read_user_content", "Read the comments people write on your posts", "page"],
    ["pages_manage_engagement", "Reply to, hide and delete comments", "page"],
    ["read_insights", "Page insights (views, engagement, followers)", "page"],
    ["leads_retrieval", "Leads from your lead forms", "leads"],
    ["business_management", "Find your business's Pages and ad accounts", "account"],
    ["ads_read", "Ads overview and campaign results", "ads"],
  ].map(([permission, feature, group]) => ({ permission, feature, group, granted: ["pages_show_list", "pages_manage_metadata", "pages_read_engagement", "read_insights", "leads_retrieval", "business_management"].includes(permission) })),
  missing: ["pages_read_user_content", "pages_manage_engagement"],
  warning: null,
};

async function stub(page: Page, connected = true) {
  await stubApp(page);
  await page.route(`${META}/permissions`, (r) => r.fulfill({ json: envelope({ doc: PERMISSIONS_CHECK }) }));
  await page.route(`${API}/api/integration/${ACCOUNT}/facebook`, (r) => r.fulfill({ json: envelope({ doc: connected ? INTEGRATION : { connected: false, data: null } }) }));
  await page.route(`${META}/overview**`, (r) => r.fulfill({ json: envelope({ doc: OVERVIEW }) }));
  await page.route(`${META}/lead-forms**`, (r) => r.fulfill({ json: list(FORMS) }));
  await page.route(`${META}/leads**`, (r) => r.fulfill({ json: list(LEADS) }));
  await page.route(`${META}/posts**`, (r) => r.fulfill({ json: list(POSTS) }));
  await page.route(`${META}/insights**`, (r) =>
    r.fulfill({
      json: envelope({
        doc: {
          page: { id: PAGES[0].id, name: PAGES[0].name, fanCount: 4210, followersCount: 4388, talkingAboutCount: 96, ratingCount: 41, overallStarRating: 4.8 },
          metrics: [],
          range: { days: 30, since: "2026-11-20T00:00:00.000Z", until: "2026-12-20T00:00:00.000Z" },
          series: [
            { name: "page_media_view", title: "Content views", description: "Times your Page's posts, stories and reels were seen", kind: "sum" },
            { name: "page_total_media_view_unique", title: "Viewers per day", description: "People who saw your content, on an average day", kind: "average" },
            { name: "page_post_engagements", title: "Post engagement", description: "Reactions, comments, shares and clicks on your posts", kind: "sum" },
            { name: "page_views_total", title: "Page visits", description: "Times people opened your Page", kind: "sum" },
            { name: "page_follows", title: "Followers", description: "People following your Page at the end of the range", kind: "latest" },
          ].map((metric, m) => {
            const series = DAYS.map((day, i) => ({ date: day.date, value: m === 4 ? 4300 + i * 3 : Math.round((m + 1) * 40 + 25 * Math.sin(i / 3) + i * (m + 1)) }));
            const total = series.reduce((sum, point) => sum + point.value, 0);
            return { ...metric, series, error: null, headline: m === 4 ? series[series.length - 1].value : m === 1 ? Math.round(total / series.length) : total };
          }),
          warning: null,
        },
      }),
    }),
  );
  // Registered last: Playwright tries the newest route first, so these win over `${META}/posts**`.
  await page.route(`${META}/posts/*/comments**`, (r) => r.fulfill({ json: envelope({ doc: { docs: COMMENTS, total: 3, after: null, warning: null } }) }));
  await page.route(`${META}/comments/*/replies**`, (r) =>
    r.fulfill({ json: envelope({ doc: { docs: [{ ...COMMENTS[1], id: "c1_r1", message: "Yes! Small offices are our favourite. Sent you a message.", author: { id: PAGES[0].id, name: PAGES[0].name, picture: null }, fromPage: true, replies: 0 }], total: 1, after: null, warning: null } }) }),
  );
}

async function shoot(page: Page, name: string, width: number) {
  await growToContent(page, width);
  await page.screenshot({ path: `test-results/facebook-${name}.png` });
  await page.evaluate(() => document.documentElement.classList.add("dark"));
  await page.waitForTimeout(500);
  await page.screenshot({ path: `test-results/facebook-${name}-dark.png` });
  await page.evaluate(() => document.documentElement.classList.remove("dark"));
}

const current = (page: Page, label: string) => page.locator('[aria-current="page"]:visible', { hasText: label }).first();

for (const size of [
  { name: "desktop", width: 1440, height: 900 },
  { name: "tablet", width: 834, height: 1112 },
  { name: "phone", width: 390, height: 844 },
]) {
  test(`facebook connect page, not connected (${size.name})`, async ({ page }) => {
    await page.setViewportSize(size);
    await stub(page, false);
    await page.goto(BASE);
    await expect(page.getByText("Facebook isn't connected to this account")).toBeVisible({ timeout: 30_000 });
    await expect(page.getByRole("button", { name: /Connect Facebook/ })).toBeVisible();
    await expect(current(page, "Page & connection")).toBeVisible();
    await expect(page.getByRole("heading", { name: "How connecting works" })).toBeVisible();
    expect.soft(await clippedContent(page)).toEqual([]);
    await shoot(page, `connect-${size.name}`, size.width);
  });

  test(`facebook overview (${size.name})`, async ({ page }) => {
    await page.setViewportSize(size);
    await stub(page);
    await page.goto(`${BASE}/overview`);
    await expect(page.getByRole("heading", { name: "Overview" })).toBeVisible({ timeout: 30_000 });
    await expect(page.getByRole("region", { name: "Connected pages" })).toContainText("Kyra Partners");
    await expect(page.getByRole("region", { name: "Lead forms" })).toContainText("Request a demo");
    await expect(page.getByText("4.7%")).toBeVisible();
    await expect(current(page, "Overview")).toBeVisible();
    expect.soft(await clippedContent(page)).toEqual([]);
    await shoot(page, `overview-${size.name}`, size.width);
  });

  test(`facebook page & connection (${size.name})`, async ({ page }) => {
    await page.setViewportSize(size);
    await stub(page);
    await page.goto(`${BASE}/setting`);
    await expect(page.getByRole("heading", { name: "Page & connection" })).toBeVisible({ timeout: 30_000 });
    await expect(page.getByRole("region", { name: "Connected pages (3)" })).toContainText("Studio North Events");
    await expect(page.getByRole("region", { name: "Instagram" })).toContainText("@studionorth.in");
    await expect(page.getByRole("region", { name: "Permissions" })).toContainText("2 permissions are missing");
    expect.soft(await clippedContent(page)).toEqual([]);
    await shoot(page, `connection-${size.name}`, size.width);
  });

  test(`facebook page screens (${size.name})`, async ({ page }) => {
    test.setTimeout(120_000); // four pages in one test
    await page.setViewportSize(size);
    await stub(page);

    for (const [path, heading, check, name] of [
      ["lead-forms", "Lead forms", "Product inquiry", "forms"],
      ["leads", "Leads", "Arjun Mehta", "leads"],
      ["posts", "Posts", "Koregaon Park", "posts"],
      ["insights", "Insights", "4,388", "insights"],
    ] as const) {
      await page.goto(`${BASE}/${path}`);
      await expect(page.getByRole("heading", { name: heading, exact: true })).toBeVisible({ timeout: 30_000 });
      await expect(page.getByText(check).first()).toBeVisible();
      expect.soft(await clippedContent(page)).toEqual([]);
      await shoot(page, `${name}-${size.name}`, size.width);
      if (name === "posts") {
        // Comments under a post (pages_read_user_content), with a Page reply and a hidden spam comment.
        await page.getByRole("button", { name: /24 comments: open comments/ }).click();
        const sheet = page.getByRole("dialog");
        await expect(sheet.getByText("Do you also design small offices?")).toBeVisible();
        await expect(sheet.getByText("Hidden")).toBeVisible();
        await sheet.getByRole("button", { name: "View 1 reply" }).click();
        await expect(sheet.getByText("Your Page")).toBeVisible();
        await page.waitForTimeout(400);
        await page.screenshot({ path: `test-results/facebook-comments-${size.name}.png` });
        await page.keyboard.press("Escape");
      }
      if (name === "insights") {
        await expect(page.getByRole("radio", { name: /Content views/ })).toHaveAttribute("aria-checked", "true");
        await page.getByRole("radio", { name: /Page visits/ }).click();
        await expect(page.getByText("Page visits per day").first()).toBeVisible();
      }
    }
  });
}
