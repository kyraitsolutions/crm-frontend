import { expect, type Page } from "@playwright/test";
import { ACCOUNT, API, envelope } from "../e2e/support/app-stubs";
import { withFeatures } from "./demo-data";

// The AI agent studio with Maya, Urban Leaf's assistant (fake data). Used by the AI chatbot and
// AI WhatsApp bot pages. A test can answer the test chat differently by routing runtime/test again.

export const BASE = `${API}/api/ai-agent/account/${ACCOUNT}`;

export const CONFIG = {
  identity: {
    name: "Maya",
    website: "https://urbanleaf.example",
    greeting: "Hi! I'm Maya from Urban Leaf. Looking for a plant, or help with an order?",
    description: "Answers questions about plants, delivery and orders, and books balcony makeover visits.",
    industry: "Plant shop",
    timezone: "Asia/Kolkata",
  },
  groundRules: ["Only quote prices from the price list.", "Hand refunds and damaged orders to a person.", "Ask for an email before sharing a custom quote."],
  voice: { preset: "friendly", customInstructions: "Warm and short. Use the customer's name once you know it.", responseLength: "short", language: "auto", interactiveReplies: true },
  skills: [
    { key: "faq", type: "faq", enabled: true, name: "Answer questions", whenToUse: "Questions about plants, care, delivery or orders", instructions: "", config: {} },
    { key: "lead", type: "lead_capture", enabled: true, name: "Capture leads", whenToUse: "Someone wants a quote or a balcony makeover", instructions: "", config: { collectFields: [{ question: "What's your email?", attribute: "email", required: true }, { question: "Which city are you in?", attribute: "city", required: false }] } },
    { key: "book", type: "book_appointment", enabled: true, name: "Book a visit", whenToUse: "Someone wants a home visit", instructions: "", config: {} },
  ],
  tools: [],
  knowledgeSourceIds: ["k1", "k2", "k3", "k4", "k5"],
  safety: { neverInventFacts: true, onHumanRequest: true, onUnknownInfo: true, onComplaint: true, onLowConfidence: true, lowConfidenceThreshold: 0.5, customerHandoffMessage: "Let me get someone from our team for you." },
  legacyWhatsApp: null,
};

export const KNOWLEDGE = [
  { id: "k1", type: "file", status: "ready", title: "Shipping policy.pdf", uri: "Shipping policy.pdf", chunkCount: 18 },
  { id: "k2", type: "url", status: "ready", title: "urbanleaf.example/plant-care", uri: "https://urbanleaf.example/plant-care", chunkCount: 42 },
  { id: "k3", type: "file", status: "ready", title: "Price list Dec 2026.docx", uri: "Price list Dec 2026.docx", chunkCount: 9 },
  { id: "k4", type: "faq", status: "ready", title: "Returns and replacements", content: "Plants that arrive damaged are replaced free within 7 days.", chunkCount: 3 },
  { id: "k5", type: "url", status: "processing", title: "urbanleaf.example/balcony-makeover", uri: "https://urbanleaf.example/balcony-makeover", progressMessage: "Reading 6 pages…" },
];

export async function stubAgent(page: Page) {
  await withFeatures(page, { WHATSAPP_AI_AGENT: true });
  await page.route(`${BASE}/**`, (route) => route.fulfill({ json: envelope({ doc: {} }) }));
  await page.route(`${BASE}`, (route) =>
    route.fulfill({
      json: envelope({
        doc: {
          agent: { id: "a1", name: "Maya", status: "live", activeVersionId: "v6", draftVersionId: "v6" },
          draft: { id: "v6", version: 6, status: "published", config: CONFIG },
          live: { id: "v6", version: 6, status: "published", publishedAt: new Date(Date.now() - 2 * 86_400_000).toISOString(), config: CONFIG },
        },
      }),
    }),
  );
  await page.route(`${BASE}/versions`, (route) => route.fulfill({ json: envelope({ doc: { versions: [{ id: "v6", version: 6, status: "published" }] } }) }));
  await page.route(`${BASE}/knowledge`, (route) => route.fulfill({ json: envelope({ doc: KNOWLEDGE }) }));
  await page.route(`${BASE}/runtime/test`, (route) =>
    route.fulfill({
      json: envelope({
        doc: {
          threadId: "t1",
          assistantMessage: "Yes, we deliver to Pune! 🌿 Orders placed before 2 pm reach you in 2–3 days, and delivery is free above ₹999.\n\nWant me to send you our balcony plant guide? What's your email?",
          detectedIntent: "delivery_question",
          routeTaken: "knowledge",
          latencyMs: 840,
        },
      }),
    }),
  );
}

export async function openStudio(page: Page, width = 1600, height = 1100) {
  await page.setViewportSize({ width, height });
  await stubAgent(page);
  await page.goto("/dashboard/settings/ai-agent");
  await expect(page.getByRole("heading", { name: "Maya", level: 1 })).toBeVisible({ timeout: 30_000 });
  // The "draft not live" banner is noise in a product picture.
  await page.getByText("Draft changes are not live yet.").evaluate((el) => ((el as HTMLElement).style.display = "none"));
  await page.waitForTimeout(800);
}

export const chatPanel = (page: Page) => page.getByRole("complementary", { name: "Test your agent" });

export async function askPune(page: Page) {
  const input = chatPanel(page).getByPlaceholder("Type a message");
  await input.fill("Do you deliver to Pune?");
  await input.press("Enter");
  await expect(chatPanel(page).getByText("Yes, we deliver to Pune!")).toBeVisible();
  await page.waitForTimeout(500);
}

// Steps about one section: the test chat beside it would only be cut off at the edge.
export const hideChat = (page: Page) => chatPanel(page).evaluate((el) => ((el as HTMLElement).style.visibility = "hidden"));

export const tab = (page: Page, name: string) => page.getByRole("tablist", { name: "Agent sections" }).getByRole("tab", { name });
