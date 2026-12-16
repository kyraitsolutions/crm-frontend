// Generated from e2e/ai-agent.spec.ts (data and stubs only). Re-run gen-stubs to refresh.
/* eslint-disable */
// @ts-nocheck
import { expect, test, type Page } from "@playwright/test";
import { ACCOUNT, API, clippedContent, envelope, growToContent, stubApp } from "../../../../e2e/support/app-stubs";

// Automation › AI agent: studio frame (header, sliding section tabs, draft banner), sections and
// the test chat (docked on desktop, a slide-over on phones). Light + dark.

export const BASE = `${API}/api/ai-agent/account/${ACCOUNT}`;

export const CONFIG = {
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

export const KNOWLEDGE = [
  { id: "k1", type: "url", status: "ready", title: "Pricing page", uri: "https://studionorth.example/pricing", chunkCount: 14 },
  { id: "k2", type: "text", status: "processing", title: "Refund policy", progressMessage: "Indexing…" },
];

export async function stub(page: Page) {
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
}

export async function shoot(page: Page, name: string, width: number, grow = false) {
  if (grow) await growToContent(page, width);
  await page.screenshot({ path: `test-results/ai-agent-${name}.png` });
  await page.evaluate(() => document.documentElement.classList.add("dark"));
  await page.waitForTimeout(500);
  await page.screenshot({ path: `test-results/ai-agent-${name}-dark.png` });
  await page.evaluate(() => document.documentElement.classList.remove("dark"));
}
