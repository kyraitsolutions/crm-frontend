import type { Page } from "@playwright/test";
import { ACCOUNT, API, envelope, stubApp } from "../e2e/support/app-stubs";

// Fake demo data (no real customers) for the website's Meta Ads, Facebook Page and Careers pages.
// A Pune interior studio, "Studio North". Shapes follow e2e/facebook-settings.spec.ts and the unit tests.

const META = `${API}/api/integration/meta/${ACCOUNT}`;
const iso = (daysAgo: number) => new Date(Date.now() - daysAgo * 86_400_000).toISOString();
const day = (daysAgo: number) => iso(daysAgo).slice(0, 10);

export const PAGE = {
  id: "1042339876",
  name: "Studio North Interiors",
  username: "studionorth",
  category: "Interior design studio",
  link: "https://www.facebook.com/studionorth",
  picture: null,
  about: "Homes and offices designed in Pune since 2014.",
  webhookSubscribed: true,
  instagram: { id: "1784", username: "studionorth.in", name: "Studio North", profilePictureUrl: null },
};

const INTEGRATION = {
  id: "int-fb",
  provider: "facebook",
  connected: true,
  data: { integrationId: "int-fb", facebookPages: [PAGE], activePageId: PAGE.id, isConnected: true, webhookSubscribed: true, onboardingCompleted: true, connectedAt: "2026-09-14T10:00:00.000Z" },
};

const DAYS = Array.from({ length: 30 }, (_, i) => ({ date: day(29 - i), leads: [3, 5, 2, 6, 4, 7, 1, 4, 8, 5][i % 10] }));
const list = (docs: unknown[]) => envelope({ docs, warning: null, pagination: { page: 1, limit: 20, totalDocs: docs.length, totalPages: 1, hasNextPage: false, hasPrevPage: false } });

const POSTS = [
  { id: "p1", message: "Our new Koregaon Park studio is open. Drop by this weekend for a free layout consultation.", createdTime: iso(3), permalink: "https://facebook.com/1", picture: null, likes: 182, comments: 24, shares: 9 },
  { id: "p2", message: "Before and after: a 2BHK in Baner, finished in six weeks.", createdTime: iso(9), permalink: "https://facebook.com/2", picture: null, likes: 96, comments: 11, shares: 4 },
  { id: "p3", message: "Three ways to make a small balcony feel twice as big.", createdTime: iso(15), permalink: "https://facebook.com/3", picture: null, likes: 64, comments: 7, shares: 12 },
];

const COMMENTS = [
  { id: "p1_c1", message: "Do you also design small offices? We need a 600 sq ft space done.", createdTime: iso(1), author: { id: "u1", name: "Neha Sharma", picture: null }, fromPage: false, likes: 2, replies: 1, isHidden: false, canHide: true, canRemove: true, canReply: true, permalink: "https://facebook.com/c1", attachment: null },
  { id: "p1_c2", message: "Love the colour palette in the reception!", createdTime: iso(2), author: { id: "u2", name: "Karan Patel", picture: null }, fromPage: false, likes: 5, replies: 0, isHidden: false, canHide: true, canRemove: true, canReply: true, permalink: null, attachment: null },
  { id: "p1_c3", message: "What's the starting price for a 3BHK?", createdTime: iso(2), author: { id: "u4", name: "Meera Iyer", picture: null }, fromPage: false, likes: 1, replies: 0, isHidden: false, canHide: true, canRemove: true, canReply: true, permalink: null, attachment: null },
  { id: "p1_c4", message: "Cheap followers here >>> bit.ly/xyz", createdTime: iso(3), author: { id: "u3", name: "Promo Bot", picture: null }, fromPage: false, likes: 0, replies: 0, isHidden: true, canHide: true, canRemove: true, canReply: true, permalink: null, attachment: null },
];

const GRANTED = ["pages_show_list", "pages_manage_metadata", "pages_read_engagement", "pages_read_user_content", "pages_manage_engagement", "read_insights", "leads_retrieval", "business_management", "ads_read", "ads_management"];
const PERMISSIONS_CHECK = {
  checkedAt: iso(0),
  tokenValid: true,
  expiresAt: null,
  pageId: PAGE.id,
  pageName: PAGE.name,
  pageTasks: ["ANALYZE", "MODERATE", "CREATE_CONTENT", "ADVERTISE"],
  granted: GRANTED,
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
    ["ads_management", "Create ads and change budgets", "ads"],
  ].map(([permission, feature, group]) => ({ permission, feature, group, granted: true })),
  missing: [],
  warning: null,
};

const INSIGHTS = {
  page: { id: PAGE.id, name: PAGE.name, fanCount: 4210, followersCount: 4388, talkingAboutCount: 96, ratingCount: 41, overallStarRating: 4.8 },
  metrics: [],
  range: { days: 30, since: iso(30), until: iso(0) },
  series: [
    { name: "page_media_view", title: "Content views", description: "Times your Page's posts, stories and reels were seen", kind: "sum" },
    { name: "page_total_media_view_unique", title: "Viewers per day", description: "People who saw your content, on an average day", kind: "average" },
    { name: "page_post_engagements", title: "Post engagement", description: "Reactions, comments, shares and clicks on your posts", kind: "sum" },
    { name: "page_views_total", title: "Page visits", description: "Times people opened your Page", kind: "sum" },
    { name: "page_follows", title: "Followers", description: "People following your Page at the end of the range", kind: "latest" },
  ].map((metric, m) => {
    const series = DAYS.map((d, i) => ({ date: d.date, value: m === 4 ? 4300 + i * 3 : Math.round((m + 1) * 140 + 60 * Math.sin(i / 3) + i * (m + 2) * 3) }));
    const total = series.reduce((sum, point) => sum + point.value, 0);
    return { ...metric, series, error: null, headline: m === 4 ? series[series.length - 1].value : m === 1 ? Math.round(total / series.length) : total };
  }),
  warning: null,
};

/** A connected Facebook Page with posts, comments, insights and every permission allowed. */
export async function stubFacebook(page: Page) {
  await stubApp(page);
  await page.route(`${META}/permissions`, (r) => r.fulfill({ json: envelope({ doc: PERMISSIONS_CHECK }) }));
  await page.route(`${API}/api/integration/${ACCOUNT}/facebook`, (r) => r.fulfill({ json: envelope({ doc: INTEGRATION }) }));
  await page.route(`${META}/overview**`, (r) =>
    r.fulfill({ json: envelope({ doc: { checkedAt: iso(0), period: 30, timezone: "Asia/Kolkata", pages: [{ ...PAGE, active: true, leads: 98 }], leads: { current: 98, previous: 81, change: 21, daily: DAYS, unassigned: 0 }, forms: { activePageId: PAGE.id, total: 3, active: 2, items: [], warning: null }, recent: [] } }) }),
  );
  await page.route(`${META}/lead-forms**`, (r) => r.fulfill({ json: list([]) }));
  await page.route(`${META}/leads**`, (r) => r.fulfill({ json: list([]) }));
  await page.route(`${META}/posts**`, (r) => r.fulfill({ json: list(POSTS) }));
  await page.route(`${META}/insights**`, (r) => r.fulfill({ json: envelope({ doc: INSIGHTS }) }));
  // Registered last: Playwright tries the newest route first.
  await page.route(`${META}/posts/*/comments**`, (r) => r.fulfill({ json: envelope({ doc: { docs: COMMENTS, total: COMMENTS.length, after: null, warning: null } }) }));
  await page.route(`${META}/comments/*/replies**`, (r) =>
    r.fulfill({ json: envelope({ doc: { docs: [{ ...COMMENTS[1], id: "c1_r1", message: "Yes! Small offices are our favourite. We've sent you a message.", author: { id: PAGE.id, name: PAGE.name, picture: null }, fromPage: true, replies: 0 }], total: 1, after: null, warning: null } }) }),
  );
}

// ── Meta Ads ──────────────────────────────────────────────────────────────────────────────────
const AD_ACCOUNT_ROW = { id: "act_2", accountId: "2", name: "Studio North Ads", currency: "INR", timezoneName: "Asia/Kolkata", accountStatus: 1, businessName: "Studio North", status: { label: "Active", health: "active" } };
const ADS_STATUS = { connected: true, adsAllowed: true, canManage: true, missingScopes: [], adAccounts: [AD_ACCOUNT_ROW], activeAdAccountId: "act_2", syncedAt: iso(0) };
const ACCOUNT_DETAILS = {
  id: "act_2", accountId: "2", name: "Studio North Ads", currency: "INR", timezoneName: "Asia/Kolkata",
  status: { code: 1, label: "Active", health: "active" }, disableReason: null,
  amountSpent: 38400, spendCap: 50000, spendCapLeft: { cap: 50000, left: 11600, percentLeft: 23 },
  balanceDue: 2150, isPrepay: false, paymentMethod: "Visa *4242", minDailyBudget: 85, businessName: "Studio North",
  createdTime: "2025-04-02T00:00:00.000Z", manageUrl: null, billingUrl: "https://business.facebook.com/billing_hub/payment_settings?asset_id=2",
};
const totals = { spend: 18420, impressions: 412000, reach: 168000, clicks: 6830, leads: 214, linkClicks: 5120, messages: 96, engagement: 2210, ctr: 1.66, cpc: 2.7, cpm: 44.7, costPerLead: 86.07 };
const daily = Array.from({ length: 30 }, (_, i) => ({ date: day(29 - i), spend: Math.round(520 + 140 * Math.sin(i / 2.5) + i * 6), leads: Math.max(2, Math.round(6 + 3 * Math.sin(i / 2) + (i % 4))), clicks: Math.round(200 + 50 * Math.sin(i / 3)) }));
const campaign = (id: string, name: string, objective: string, label: string, tone: string, isOn: boolean, budget: unknown, spend: number, result: { label: string; value: number }, costPerResult: number | null) => ({
  id, name, objective, objectiveCode: null, status: { label, tone }, isOn, budget, startTime: iso(40), stopTime: null, createdTime: iso(41), spend, impressions: Math.round(spend * 22), clicks: Math.round(spend / 2.6), ctr: 1.7, result, costPerResult,
});
const CAMPAIGNS = [
  campaign("c1", "Baner 3BHK · site visits", "Leads", "Active", "live", true, { kind: "daily", total: 800, left: 120, percentLeft: 15 }, 7420, { label: "Leads", value: 96 }, 77.29),
  campaign("c2", "Office interiors · Pune", "Leads", "Active", "live", true, { kind: "daily", total: 600, left: 410, percentLeft: 68 }, 5180, { label: "Leads", value: 71 }, 72.96),
  campaign("c3", "WhatsApp: free layout consult", "Messages", "Active", "live", true, { kind: "lifetime", total: 12000, left: 6900, percentLeft: 58 }, 3410, { label: "Chats started", value: 96 }, 35.52),
  campaign("c4", "Koregaon Park studio launch", "Website traffic", "In review", "review", true, { kind: "daily", total: 400, left: 400, percentLeft: 100 }, 0, { label: "Link clicks", value: 0 }, null),
  campaign("c5", "Diwali offer", "Leads", "Paused", "paused", false, { kind: "daily", total: 500, left: 500, percentLeft: 100 }, 2410, { label: "Leads", value: 47 }, 51.28),
];
const ADS_OVERVIEW = {
  period: 30, range: { since: day(29), until: day(0) }, account: ACCOUNT_DETAILS, totals,
  change: { spend: 12.5, leads: 18.2, clicks: 6.4, impressions: 3.1, costPerLead: -4.8 }, daily,
  campaigns: {
    active: 3, needsAttention: 1, total: 5,
    top: CAMPAIGNS.slice(0, 4).map((c) => ({ id: c.id, name: c.name, objective: c.objective, status: c.status, budget: c.budget, spend: c.spend, results: c.result.value, leads: c.result.label === "Leads" ? c.result.value : 0, costPerLead: c.costPerResult })),
  },
  alerts: [
    { id: "a1", kind: "campaign_budget", entityId: "c1", entityName: "Baner 3BHK · site visits", percentLeft: 15, sentAt: iso(0.1) },
    { id: "a2", kind: "account_spend_cap", entityId: "act_2", entityName: "Studio North Ads", percentLeft: 23, sentAt: iso(1.2) },
  ],
};
const ALERT_SETTINGS = { enabled: true, accountThresholdPercent: 25, campaignThresholdPercent: 20, accountIssues: true, lastCheckedAt: iso(0.02), lastCheckError: null, recent: ADS_OVERVIEW.alerts };

/** Facebook connected plus an ad account with a month of results. */
export async function stubMetaAds(page: Page) {
  await stubFacebook(page);
  const ADS = `${META}/ads`;
  await page.route(`${ADS}/status**`, (r) => r.fulfill({ json: envelope({ doc: ADS_STATUS }) }));
  await page.route(`${ADS}/account**`, (r) => r.fulfill({ json: envelope({ doc: ACCOUNT_DETAILS }) }));
  await page.route(`${ADS}/overview**`, (r) => r.fulfill({ json: envelope({ doc: ADS_OVERVIEW }) }));
  await page.route(`${ADS}/alerts**`, (r) => r.fulfill({ json: envelope({ doc: ALERT_SETTINGS }) }));
  await page.route(`${ADS}/create/options**`, (r) =>
    r.fulfill({ json: envelope({ doc: { adAccount: { id: "act_2", name: "Studio North Ads", currency: "INR", timezoneName: "Asia/Kolkata" }, minDailyBudget: 85, canManage: true, pages: [{ id: PAGE.id, name: PAGE.name, picture: null, instagram: { id: "1784", username: "studionorth.in" } }], activePageId: PAGE.id, callToActions: { lead: ["SIGN_UP", "GET_QUOTE", "LEARN_MORE"], traffic: ["LEARN_MORE", "BOOK_NOW", "CONTACT_US"], messages: ["WHATSAPP_MESSAGE", "MESSAGE_PAGE"], boost: ["LEARN_MORE"] } } }) }),
  );
  await page.route(`${ADS}/create/lead-forms**`, (r) => r.fulfill({ json: envelope({ doc: { forms: [{ id: "f1", name: "Book a free site visit", status: "ACTIVE", leads: 412 }, { id: "f2", name: "Office interiors enquiry", status: "ACTIVE", leads: 160 }], warning: null } }) }));
  await page.route(`${ADS}/create/posts**`, (r) => r.fulfill({ json: envelope({ doc: { posts: POSTS.map((p) => ({ id: p.id, message: p.message, picture: null, createdTime: p.createdTime, permalink: p.permalink })), warning: null } }) }));
  await page.route(`${ADS}/create/estimate**`, (r) => r.fulfill({ json: envelope({ doc: { reach: { lower: 182000, upper: 246000 } } }) }));
  await page.route(`${ADS}/campaigns**`, (r) => r.fulfill({ json: envelope({ doc: { period: 30, range: ADS_OVERVIEW.range, currency: "INR", campaigns: CAMPAIGNS, totals } }) }));
}

// ── Careers ───────────────────────────────────────────────────────────────────────────────────
const job = (id: string, title: string, department: string, location: string, type: string, applications: number, newApplications: number, status = "open", live = true) => ({
  id, slug: id, title, department, type, location, experience: "2–4 years", salary: "", overview: "", status, live, closesAt: null, sortOrder: 0,
  responsibilities: [], requirements: [], skills: [], goodToHave: [], benefits: [], hiringProcess: [],
  publishedAt: status === "open" ? iso(12) : null, createdAt: iso(14), updatedAt: iso(2), applications, newApplications,
  linkedinPost: id === "interior-designer" ? { postedAt: iso(10), url: "https://www.linkedin.com/feed/", author: "Asha Rao" } : null,
});
const JOBS = [
  job("interior-designer", "Senior Interior Designer", "Design", "Pune", "Full Time", 38, 6),
  job("site-supervisor", "Site Supervisor", "Projects", "Pune", "Full Time", 21, 4),
  job("3d-visualiser", "3D Visualiser", "Design", "Remote", "Full Time", 17, 2),
  job("sales-consultant", "Sales Consultant", "Sales", "Mumbai", "Full Time", 12, 5),
  job("design-intern", "Design Intern", "Design", "Pune", "Internship", 0, 0, "draft", false),
];
const applicant = (id: string, name: string, jobId: string, jobTitle: string, stage: string, daysAgo: number, location: string, experience: string, rating: number) => ({
  id, jobId, jobTitle, name, email: `${name.split(" ")[0].toLowerCase()}@example.com`, phone: "+91 98200 11223", currentLocation: location, experience, stage, rating,
  resume: { fileName: `${name} - CV.pdf`, size: 180_000, emailedTo: ["hiring@studionorth.example"], emailedAt: iso(daysAgo) }, notesCount: stage === "interview" ? 2 : 0,
  createdAt: iso(daysAgo), updatedAt: iso(daysAgo), currentCompany: "", noticePeriod: "30 days", linkedinUrl: "", portfolioUrl: "https://behance.net/demo", coverNote: "",
  consentAt: iso(daysAgo), source: { page: "https://studionorth.example/careers/interior-designer" }, notes: [], history: [{ stage: "new", byName: "Website", at: iso(daysAgo) }],
});
const APPLICATIONS = [
  applicant("a1", "Ishita Deshpande", "interior-designer", "Senior Interior Designer", "new", 0.2, "Pune", "5 years", 0),
  applicant("a2", "Rahul Verma", "site-supervisor", "Site Supervisor", "screening", 1, "Pimpri", "4 years", 4),
  applicant("a3", "Ananya Kulkarni", "interior-designer", "Senior Interior Designer", "interview", 2, "Pune", "6 years", 5),
  applicant("a4", "Farhan Shaikh", "3d-visualiser", "3D Visualiser", "new", 2.5, "Nashik", "3 years", 0),
  applicant("a5", "Sneha Joshi", "sales-consultant", "Sales Consultant", "offer", 6, "Mumbai", "4 years", 4),
  applicant("a6", "Vikram Nair", "interior-designer", "Senior Interior Designer", "screening", 4, "Bengaluru", "7 years", 3),
];
const LINKEDIN = {
  configured: true, allowed: true, orgPosting: true, connected: true, expired: false,
  member: { name: "Asha Rao", email: "asha@studionorth.example", picture: "" }, expiresAt: iso(-50), connectedAt: iso(10),
  authors: [{ urn: "urn:li:organization:1", name: "Studio North Interiors", kind: "organization" }, { urn: "urn:li:person:abc", name: "Asha Rao", kind: "person" }], author: "urn:li:organization:1",
};
const CAREERS_SETTINGS = {
  notifyEmails: ["hiring@studionorth.example"], defaultEmail: "hello@studionorth.example", websiteEnabled: true, careersPageUrl: "https://studionorth.example/careers",
  linkedinAllowed: true, linkedin: LINKEDIN,
  publicApi: { jobs: `${API}/api/public/careers/${ACCOUNT}/jobs`, job: `${API}/api/public/careers/${ACCOUNT}/jobs/{slug}`, apply: `${API}/api/public/careers/${ACCOUNT}/apply` },
};

/** Careers switched on with open roles, applications and LinkedIn connected. */
export async function stubCareers(page: Page) {
  await stubApp(page);
  const C = `${API}/api/careers/${ACCOUNT}`;
  await page.route(`${C}/enabled**`, (r) => r.fulfill({ json: envelope({ doc: { enabled: true, websiteEnabled: true, linkedinAllowed: true } }) }));
  await page.route(`${C}/settings**`, (r) => r.fulfill({ json: envelope({ doc: CAREERS_SETTINGS }) }));
  await page.route(`${C}/linkedin**`, (r) => r.fulfill({ json: envelope({ doc: LINKEDIN }) }));
  await page.route(`${C}/jobs**`, (r) => {
    const id = new URL(r.request().url()).pathname.split("/jobs/")[1];
    if (id && !id.includes("/")) return r.fulfill({ json: envelope({ doc: { ...JOBS.find((j) => j.id === id)!, overview: "Lead residential projects from the first brief to handover: concepts, material boards, drawings and site visits with our project team.", responsibilities: ["Own 4–6 home projects at a time", "Present concepts and material boards to clients", "Work with site supervisors on drawings and changes"], requirements: ["5+ years in residential interiors", "AutoCAD and SketchUp", "A portfolio of finished homes"], skills: ["Space planning", "AutoCAD", "SketchUp", "Client presentations"], benefits: ["Health insurance", "Project bonus", "Hybrid Fridays"] } }) });
    return r.fulfill({ json: envelope({ docs: JOBS, general: { applications: 4, newApplications: 1 } }) });
  });
  await page.route(`${C}/applications**`, (r) => {
    const id = new URL(r.request().url()).pathname.split("/applications/")[1];
    if (id && !id.includes("/")) return r.fulfill({ json: envelope({ doc: APPLICATIONS.find((a) => a.id === id) || APPLICATIONS[0] }) });
    return r.fulfill({ json: envelope({ docs: APPLICATIONS, total: APPLICATIONS.length, page: 1, limit: 20, stages: { new: 2, screening: 2, interview: 1, offer: 1, hired: 0, rejected: 0 } }) });
  });
}
