// Generated from e2e/chatbots.spec.ts (data and stubs only). Re-run gen-stubs to refresh.
/* eslint-disable */
// @ts-nocheck
import { expect, test, type Page } from "@playwright/test";
import { ACCOUNT, API, clippedContent, envelope, growToContent, stubApp } from "../../../../e2e/support/app-stubs";

// Chatbots: list and builder (settings + live preview + install code), desktop and phone, light + dark.

export const PAGE = `/dashboard/account/${ACCOUNT}/chatbot`;

export const BOT = {
  id: "b1",
  name: "Website help",
  description: "Answers delivery and pricing questions, takes phone numbers for the sales team.",
  status: true,
  flowId: "f1",
  createdAt: "2026-11-02T10:00:00.000Z",
  theme: { backgroundColor: "#E11D48", userMessageColor: "#FFFFFF", messageColor: "#1F2937", typeface: "Inter", fontSize: 14, avatarUrl: "", showAvatar: true, showLauncher: true, launcherLabel: "Need help? Chat with us", widgetPosition: "bottom-right", roundedCorners: true, showTimestamps: true },
  config: { showBranding: true, enableBrandLabel: false, brandLabelText: "", autoOpenAfterSeconds: 5, showTypingIndicator: true, enableRantingAndFeedback: true, ratingAndFeedback: { rating: 5, feedback: "" } },
  conversation: { showWelcomeMessage: true, welcomeMessage: "Hi there! How can we help you today?" },
};

export async function stub(page: Page) {
  await stubApp(page);
  await page.route(`${API}/api/subscription`, (route) =>
    route.fulfill({
      json: envelope({ doc: { isExpired: false, isActive: true, features: { CHATBOTS: true }, limits: {}, usage: {}, plan: { name: "Pro" }, trial: { daysRemaining: 0 }, expirationPrompt: { shouldShow: false } } }),
    }),
  );
  await page.route(`${API}/api/chatflow/${ACCOUNT}`, (route) =>
    route.fulfill({ json: envelope({ docs: [{ id: "f1", name: "Lead capture", status: "published" }, { id: "f2", name: "Pricing questions", status: "draft" }] }) }),
  );
  await page.route(`${API}/api/account/${ACCOUNT}/chatbots**`, (route) =>
    route.fulfill({
      json: envelope({
        docs: [
          BOT,
          { ...BOT, id: "b2", name: "Support after hours", description: "Collects questions at night and hands them to the team in the morning.", status: false, flowId: "f2" },
          { ...BOT, id: "b3", name: "Pricing", description: "", status: true, flowId: null },
        ],
        counts: { total: 3, active: 2 },
        pagination: { totalDocs: 3, totalPages: 1 },
      }),
    }),
  );
  await page.route(`${API}/api/account/${ACCOUNT}/chatbot/b1`, (route) => route.fulfill({ json: envelope({ docs: BOT }) }));
}

export async function shoot(page: Page, name: string, width: number) {
  await growToContent(page, width);
  await page.screenshot({ path: `test-results/chatbots-${name}.png` });
  await page.evaluate(() => document.documentElement.classList.add("dark"));
  await page.waitForTimeout(500);
  await page.screenshot({ path: `test-results/chatbots-${name}-dark.png` });
  await page.evaluate(() => document.documentElement.classList.remove("dark"));
}
