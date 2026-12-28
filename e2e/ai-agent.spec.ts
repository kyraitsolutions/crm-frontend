import { expect, test, type Page } from "@playwright/test";
import { ACCOUNT, API, clippedContent, envelope, growToContent, stubApp } from "./support/app-stubs";

// Automation › AI agent: studio frame (header, sliding section tabs, draft banner), sections and
// the test chat (docked on desktop, a slide-over on phones). Light + dark.

const BASE = `${API}/api/ai-agent/account/${ACCOUNT}`;

const CONFIG = {
  identity: {
    name: "Aria",
    website: "https://studionorth.example",
    greeting: "Hi! I'm Aria from Studio North. How can I help?",
    description: "Answers questions about plans, bookings and orders for Studio North.",
    industry: "Design studio",
    timezone: "Asia/Kolkata",
  },
  groundRules: ["Never share prices that are not on the website.", "Hand over refunds to a person."],
  voice: { preset: "friendly", customInstructions: "", responseLength: "short", language: "auto", interactiveReplies: true },
  skills: [
    { key: "faq", type: "faq", enabled: true, name: "Answer questions", whenToUse: "Questions about the studio", instructions: "", config: {} },
    {
      key: "lead",
      type: "lead_capture",
      enabled: false,
      name: "Capture leads",
      whenToUse: "Someone wants a quote",
      instructions: "",
      config: { collectFields: [{ question: "What's your email?", attribute: "email", required: true }] },
    },
  ],
  tools: [],
  knowledgeSourceIds: [],
  safety: {
    neverInventFacts: true,
    onHumanRequest: true,
    onUnknownInfo: true,
    onComplaint: true,
    onLowConfidence: false,
    lowConfidenceThreshold: 0.5,
    customerHandoffMessage: "Connecting you to our team.",
  },
  legacyWhatsApp: null,
};

const KNOWLEDGE = [
  { id: "k1", type: "url", status: "ready", title: "Pricing page", uri: "https://studionorth.example/pricing", documentCount: 2, chunkCount: 14 },
  {
    id: "k3",
    type: "file",
    status: "ready",
    title: "Studio handbook",
    // A long file URL must not widen the page (it used to push the test chat off a 24-inch screen).
    uri: "https://d451q7kfz4osw.cloudfront.net/tenants/6a7c846e42116e6531df0b67/media/1790408625796-studio_handbook_final_version.pdf",
    chunkCount: 9,
  },
  { id: "k2", type: "text", status: "processing", title: "Refund policy", progressMessage: "Indexing…" },
];

async function stub(page: Page) {
  await stubApp(page);
  await page.route(`${API}/api/subscription`, (route) =>
    route.fulfill({
      json: envelope({
        doc: {
          isExpired: false,
          isActive: true,
          features: { WHATSAPP_AI_AGENT: true },
          limits: {},
          usage: {},
          plan: { name: "Pro" },
          trial: { daysRemaining: 0 },
          expirationPrompt: { shouldShow: false },
        },
      }),
    }),
  );
  // Anything not stubbed below answers with an empty doc.
  await page.route(`${BASE}/**`, (route) => route.fulfill({ json: envelope({ doc: {} }) }));
  await page.route(`${BASE}`, (route) =>
    route.fulfill({
      json: envelope({
        doc: {
          agent: { id: "a1", name: "Aria", status: "live", activeVersionId: "v3", draftVersionId: "v4" },
          draft: { id: "v4", version: 4, status: "draft", config: CONFIG },
          live: { id: "v3", version: 3, status: "published", publishedAt: "2026-12-10T10:00:00.000Z" },
        },
      }),
    }),
  );
  await page.route(`${BASE}/versions`, (route) =>
    route.fulfill({ json: envelope({ doc: { versions: [{ id: "v3", version: 3, status: "published" }] } }) }),
  );
  await page.route(`${BASE}/knowledge`, (route) => route.fulfill({ json: envelope({ doc: KNOWLEDGE }) }));
  await page.route(`${BASE}/knowledge/k1/documents`, (route) =>
    route.fulfill({
      json: envelope({
        doc: {
          source: KNOWLEDGE[0],
          documents: [
            { id: "d1", title: "Pricing", sourceUrl: "https://studionorth.example/pricing", status: "ready", chunkCount: 9, characters: 7200, included: true, pageNumber: 1 },
            { id: "d2", title: "Careers", sourceUrl: "https://studionorth.example/careers", status: "ready", chunkCount: 5, characters: 3100, included: false, pageNumber: 2 },
          ],
        },
      }),
    }),
  );
  await page.route(`${BASE}/knowledge/k1/documents/d1`, (route) =>
    route.fulfill({
      json: envelope({
        doc: {
          id: "d1",
          title: "Pricing",
          sourceUrl: "https://studionorth.example/pricing",
          included: true,
          chunkCount: 2,
          chunks: [
            { index: 0, content: "Starter plan: 499 a month, one brand kit, two revisions." },
            { index: 1, content: "Studio plan: 1,499 a month, unlimited revisions and a dedicated designer." },
          ],
        },
      }),
    }),
  );
}

async function shoot(page: Page, name: string, width: number, grow = false) {
  if (grow) await growToContent(page, width);
  await page.screenshot({ path: `test-results/ai-agent-${name}.png` });
  await page.evaluate(() => document.documentElement.classList.add("dark"));
  await page.waitForTimeout(500);
  await page.screenshot({ path: `test-results/ai-agent-${name}-dark.png` });
  await page.evaluate(() => document.documentElement.classList.remove("dark"));
}

for (const size of [
  { name: "desktop", width: 1440, height: 900 },
  { name: "wide", width: 1920, height: 1080 },
  { name: "phone", width: 390, height: 844 },
]) {
  test(`AI agent studio (${size.name})`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize(size);
    await stub(page);

    await page.goto("/dashboard/settings/ai-agent");
    await expect(page.getByRole("heading", { name: "Aria", level: 1 })).toBeVisible({ timeout: 30_000 });
    await expect(page.getByText("Draft changes are not live yet.")).toBeVisible();
    const tabs = page.getByRole("tablist", { name: "Agent sections" });
    await expect(tabs.getByRole("tab", { name: "Profile" })).toHaveAttribute("aria-selected", "true");
    expect.soft(await clippedContent(page)).toEqual([]);

    if (size.name !== "phone") {
      await expect(page.getByRole("complementary", { name: "Test your agent" })).toBeVisible();
    } else {
      await expect(page.getByRole("complementary", { name: "Test your agent" })).toBeHidden();
    }
    await shoot(page, `profile-${size.name}`, size.width);

    await tabs.getByRole("tab", { name: "Skills" }).click();
    await expect(tabs.getByRole("tab", { name: "Skills" })).toHaveAttribute("aria-selected", "true");
    await expect(page.getByRole("checkbox", { name: "Enable Answer questions" })).toHaveAttribute("aria-checked", "true");
    await page.getByRole("checkbox", { name: "Enable Capture leads" }).click();
    await expect(page.getByRole("checkbox", { name: "Enable Capture leads" })).toHaveAttribute("aria-checked", "true");
    await page.waitForTimeout(400);
    await shoot(page, `skills-${size.name}`, size.width);

    await tabs.getByRole("tab", { name: "Knowledge" }).click();
    await expect(page.getByText("Pricing page")).toBeVisible();
    expect.soft(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
    await page.waitForTimeout(400);
    await shoot(page, `knowledge-${size.name}`, size.width);

    // Review what was crawled: open a page's sections; turned-off pages show as Off.
    await page.getByRole("button", { name: "Review content" }).first().click();
    const sheet = page.getByRole("dialog");
    await expect(sheet.getByRole("switch", { name: "Use Careers in answers" })).toHaveAttribute("aria-checked", "false");
    await sheet.getByRole("button", { name: /^Pricing/ }).click();
    await expect(sheet.getByText("Starter plan: 499 a month")).toBeVisible();
    await page.waitForTimeout(400);
    await shoot(page, `knowledge-review-${size.name}`, size.width);
    await page.keyboard.press("Escape");
    await expect(sheet).toBeHidden();

    await tabs.getByRole("tab", { name: "Voice" }).click();
    await expect(page.getByRole("combobox", { name: "Preset" })).toBeVisible();
    await page.waitForTimeout(400);
    await shoot(page, `voice-${size.name}`, size.width);

    if (size.name === "phone") {
      await page.getByRole("button", { name: "Test agent" }).click();
      const sheet = page.getByRole("dialog", { name: "Test your agent" });
      await expect(sheet).toBeVisible();
      await page.waitForTimeout(400);
      await shoot(page, `test-${size.name}`, size.width);
      await sheet.getByRole("button", { name: "Close test chat" }).last().click();
      await expect(sheet).toBeHidden();
    }
  });
}
