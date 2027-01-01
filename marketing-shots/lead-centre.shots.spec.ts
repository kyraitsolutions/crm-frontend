import { expect, test, type Page } from "@playwright/test";
import { ACCOUNT, API, envelope, stubApp } from "../e2e/support/app-stubs";
import { ago, ahead, conversations, stubLeads, stubTeam } from "./demo-data";
import { aspectOf, capture, focusClip, inside, pageArea, PRODUCT, READABLE_WIDTH, spotlight } from "./shots-helpers";

// /product/lead-centre: hero + 4 steps, 1280 × 960 close-ups in images/products/lead-centre/.

const A = aspectOf(PRODUCT);
const DIR = "products/lead-centre";
const LIST = `/dashboard/account/${ACCOUNT}/leads`;

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await stubApp(page);
});

async function openList(page: Page) {
  await stubLeads(page);
  await page.goto(LIST);
  await expect(page.getByRole("link", { name: "Priya Raman" })).toBeVisible({ timeout: 30_000 });
}
const leadsCard = (page: Page) => inside(page, page.getByRole("region", { name: "Leads" }));

test("hero", async ({ page }) => {
  await openList(page);
  // Table from Name to Stage/Owner, six rows: who, where from, how far along.
  await capture(page, `${DIR}/hero.webp`, PRODUCT, async () =>
    focusClip(page, [page.getByRole("columnheader", { name: "Select all on this page" }), page.getByRole("columnheader", { name: "Owner" }), page.getByRole("link", { name: "Arjun Mehta" })], A, { pad: 20, grow: "start", maxWidth: READABLE_WIDTH + 40, within: await leadsCard(page) }),
    { right: true, bottom: true },
  );
});

test("step-1 leads arrive", async ({ page }) => {
  // A website-form lead: the header with its tags, and "Where they came from" (place from the
  // visitor's IP, device, the page it was sent from, the ad campaign, visits).
  await stubTeam(page);
  const lead = {
    id: "l2", accountId: ACCOUNT, name: "Rohan Kulkarni", email: "rohan.k@example.com", phone: "+91 98221 40517", company: "Kulkarni Builders", title: "Director", website: "",
    stage: "new", status: "active", source: { name: "Web form" }, assignedTo: { userId: "1", firstName: "Aanya", profilePicture: "" }, tags: ["google-ads", "3bhk", "site-visit"],
    notes: [], emails: [], createdAt: ago(18), updatedAt: ago(18),
    meta: {
      ip: "103.21.58.10",
      userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 19_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/19.1 Mobile/15E148 Safari/604.1",
      location: { city: "Pune", region: "Maharashtra", country: "India", countryCode: "IN", timezone: "Asia/Kolkata", isp: "Bharti Airtel" },
      device: { type: "mobile", os: "iOS", osVersion: "19.1", brand: "Apple", model: "iPhone", browser: "Safari" },
      page: { url: "https://studionorth.example/contact", host: "studionorth.example", path: "/contact", landingPage: "https://studionorth.example/projects/baner-heights?utm_source=google&utm_medium=cpc&utm_campaign=baner-3bhk", referrer: "https://www.google.com/" },
      attribution: { channel: "paid_search", source: "google", medium: "cpc", campaign: "baner-3bhk" },
      visitor: { firstVisitAt: ago(60 * 26), visits: 3, pagesViewed: 9, language: "en-IN", timezone: "Asia/Kolkata", screen: "393x852" },
    },
  };
  await page.route(`${API}/api/account/${ACCOUNT}/lead/l2/details`, (route) => route.fulfill({ json: envelope({ doc: lead }) }));
  await page.route(`${API}/api/account/${ACCOUNT}/lead/l2/ai-summary**`, (route) => route.fulfill({ json: envelope({ doc: null }) }));
  await page.route(`${API}/api/account/${ACCOUNT}/lead/l2/conversations`, (route) => route.fulfill({ json: envelope({ docs: [] }) }));
  await page.route(`${API}/api/account/${ACCOUNT}/lead/l2/follow-ups`, (route) => route.fulfill({ json: envelope({ docs: [] }) }));
  await page.route(`${API}/api/activity-logs/**`, (route) => route.fulfill({ json: envelope({ docs: [] }) }));
  await page.setViewportSize({ width: 1680, height: 1200 });
  await page.goto(`${LIST}/l2/lead-details`);
  const source = page.getByRole("region", { name: "Where they came from" });
  await expect(source.getByText("Pune, Maharashtra, India")).toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(500);
  // The card lives in the narrow side panel; for the close-up, show it in the wide middle column
  // (above the activity tabs) so it reads at a 4:3 crop.
  await page.evaluate(() => {
    const card = document.querySelector<HTMLElement>("section[aria-label='Where they came from'], [role=region][aria-label='Where they came from']")
      ?? Array.from(document.querySelectorAll<HTMLElement>("section")).find((el) => el.getAttribute("aria-labelledby") && el.querySelector("h2,h3")?.textContent?.includes("Where they came from"));
    const tabs = Array.from(document.querySelectorAll<HTMLElement>("[role=tablist]")).find((el) => el.textContent?.includes("Activity"));
    let column = tabs?.parentElement;
    while (column && column.parentElement && column.parentElement.children.length < 3) column = column.parentElement;
    if (card && column) {
      column.insertBefore(card, column.firstChild);
      Object.assign(column.style, { display: "flex", flexDirection: "column", gap: "16px" });
    }
    document.querySelectorAll("*").forEach((el) => { if (el.scrollTop) el.scrollTop = 0; });
  });
  await page.waitForTimeout(300);
  if (process.env.PROBE) {
    await page.screenshot({ path: `${process.env.PROBE}/lead-source-top.png`, fullPage: true });
    return;
  }
  await capture(page, `${DIR}/step-1.webp`, PRODUCT, async () =>
    focusClip(page, [source], A, { pad: 24, grow: "center", maxWidth: READABLE_WIDTH + 140, within: await pageArea(page) }),
  );
});

test("step-2 filter and assign", async ({ page }) => {
  await openList(page);
  await page.getByRole("button", { name: "Filters" }).click();
  const panel = page.getByRole("dialog").last();
  await expect(panel).toBeVisible();
  await page.waitForTimeout(400);
  await spotlight(page);
  // The filter panel with the toolbar it opens from.
  await capture(page, `${DIR}/step-2.webp`, PRODUCT, async () =>
    focusClip(page, [panel], A, { pad: 28, within: await pageArea(page) }),
  );
});

test("step-3 lead detail", async ({ page }) => {
  await stubTeam(page);
  const lead = {
    id: "l1", accountId: ACCOUNT, name: "Priya Raman", email: "priya@example.com", phone: "+91 98200 11223", company: "Sunrise Dental", title: "Clinic owner", website: "sunrisedental.example",
    stage: "qualified", status: "active", source: { name: "whatsapp" }, assignedTo: { userId: "1", firstName: "Aanya", profilePicture: "" }, tags: ["pricing", "annual-plan"], score: 92,
    notes: [{ activitySource: "phone_call", attachment: "", message: "Wants the annual plan for 3 front-desk staff. Demo booked for tomorrow 11 AM.", createdBy: "1", createdAt: ago(90) }],
    emails: [], meta: { location: { city: "Pune", country: "India" } }, convertedAt: ago(120), conversionSource: "whatsapp_ai_agent", createdAt: ago(3000), updatedAt: ago(60),
  };
  await page.route(`${API}/api/account/${ACCOUNT}/lead/l1/details`, (route) => route.fulfill({ json: envelope({ doc: lead }) }));
  await page.route(`${API}/api/account/${ACCOUNT}/lead/l1/ai-summary**`, (route) =>
    route.fulfill({
      json: envelope({
        doc: {
          summary: "Priya runs a dental clinic in Pune and is comparing CRMs for WhatsApp follow-ups. She asked for annual pricing and agreed to a demo tomorrow at 11 AM.",
          intent: "Buy the annual Growth plan", lead_temperature: "hot", budget: "₹2,500/month", timeline: "This month",
          key_requirements: ["WhatsApp inbox", "Appointment reminders", "3 team seats"], objections: ["Wants to see reports first"],
          next_action: "Run the demo tomorrow, then send the annual plan quote.",
        },
      }),
    }),
  );
  await page.route(`${API}/api/account/${ACCOUNT}/lead/l1/conversations`, (route) => route.fulfill({ json: envelope({ docs: [conversations[0]] }) }));
  await page.route(`${API}/api/account/${ACCOUNT}/lead/l1/follow-ups`, (route) =>
    route.fulfill({ json: envelope({ docs: [{ id: "f9", title: "Demo call", dueAt: ahead(20), done: false, completedAt: null, assignee: { id: "1", name: "Aanya Sharma" }, entityType: "lead", entityId: "l1", linked: false, createdAt: ago(60) }] }) }),
  );
  await page.route(`${API}/api/activity-logs/**`, (route) =>
    route.fulfill({
      json: envelope({
        docs: [
          { id: "a1", actor: { type: "user", id: "1", name: "Aanya Sharma" }, entityType: "lead", entityId: "l1", action: "status_changed", changes: { stage: { from: "contacted", to: "qualified" } }, metadata: {}, createdAt: ago(60) },
          { id: "a2", actor: { type: "user", id: "1", name: "Aanya Sharma" }, entityType: "lead", entityId: "l1", action: "assigned", changes: { assignedTo: { from: null, to: "Aanya Sharma" } }, metadata: {}, createdAt: ago(110) },
          { id: "a3", actor: { type: "system", id: "ai", name: "AI agent" }, entityType: "lead", entityId: "l1", action: "created", changes: {}, metadata: { source: "whatsapp" }, createdAt: ago(120) },
        ],
      }),
    }),
  );
  await page.setViewportSize({ width: 1680, height: 1200 });
  await page.goto(`${LIST}/l1/lead-details`);
  await expect(page.getByText("Priya Raman").first()).toBeVisible({ timeout: 30_000 });
  const generate = page.getByRole("button", { name: "Generate summary" });
  if (await generate.count()) await generate.first().click();
  await expect(page.getByText("comparing CRMs").first()).toBeVisible();
  await page.waitForTimeout(500);
  // Wide screen (2xl): contact | activity | side panel. Lift the AI summary to the top of the
  // side panel so it sits beside the activity timeline, then scroll back to the top.
  await page.evaluate(() => {
    const card = document.querySelector<HTMLElement>("section[aria-labelledby=lead-ai-title]");
    const panel = card?.parentElement;
    if (card && panel) {
      panel.style.display = "flex";
      panel.style.flexDirection = "column";
      card.style.order = "-1";
    }
    document.querySelectorAll("*").forEach((el) => { if (el.scrollTop) el.scrollTop = 0; });
  });
  await page.waitForTimeout(400);
  if (process.env.PROBE) {
    await page.screenshot({ path: `${process.env.PROBE}/lead-detail-top.png` });
    return;
  }
  await capture(page, `${DIR}/step-3.webp`, PRODUCT, async () =>
    focusClip(page, [page.locator("section[aria-labelledby=lead-ai-title]")], A, { pad: 24, grow: "end", maxWidth: READABLE_WIDTH + 40, within: await pageArea(page) }),
    { bottom: true, color: "#F9FAFB" },
  );
});

test("step-4 change stage", async ({ page }) => {
  await openList(page);
  await page.getByRole("button", { name: /^Stage: Contacted\. Change stage/ }).first().click();
  const menu = page.getByRole("menu").or(page.getByRole("listbox")).or(page.getByRole("dialog")).last();
  await expect(menu).toBeVisible();
  await page.waitForTimeout(300);
  await spotlight(page, 0.5);
  await capture(page, `${DIR}/step-4.webp`, PRODUCT, async () =>
    focusClip(page, [menu, page.getByRole("link", { name: "Kabir Malhotra" })], A, { pad: 32, minWidth: 760, within: await leadsCard(page) }),
    { right: true },
  );
});
