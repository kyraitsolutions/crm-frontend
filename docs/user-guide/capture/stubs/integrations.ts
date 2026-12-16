// Generated from e2e/integrations.spec.ts (data and stubs only). Re-run gen-stubs to refresh.
/* eslint-disable */
// @ts-nocheck
import { expect, test, type Page } from "@playwright/test";
import { ACCOUNT, API, clippedContent, envelope, stubApp } from "../../../../e2e/support/app-stubs";

// Settings › Integrations: list and Manage page at desktop / tablet / phone, light + dark.

export const OVERVIEW = {
  checkedAt: "2026-12-09T10:00:00.000Z",
  items: {
    whatsapp: {
      status: "connected",
      integrationId: "int-wa",
      connectedAt: "2026-11-02T10:00:00.000Z",
      details: { phone: "+91 98765 43210", verifiedName: "Northstar", qualityRating: "GREEN", messagingLimit: "TIER_1K", business: "Northstar Pvt Ltd", waba: "Northstar WABA" },
      stats: { chats30d: 412, leads30d: 58 },
    },
    facebook: {
      status: "connected",
      integrationId: "int-fb",
      connectedAt: "2026-11-05T10:00:00.000Z",
      details: { pages: [{ id: "p1", name: "Northstar Realty", webhookSubscribed: true, active: true }], pagesWithoutLeads: 0 },
      stats: { leads30d: 124, chats30d: 9 },
    },
    instagram: { status: "connected", integrationId: "int-fb", connectedAt: "2026-11-05T10:00:00.000Z", details: { accounts: [{ id: "ig1", username: "northstar.realty", pageName: "Northstar Realty" }] }, stats: { chats30d: 37, leads30d: 6 } },
    website_chat: { status: "built_in", details: { chatbots: 3, live: 2 }, stats: { chats30d: 90, leads30d: 14 } },
    lead_forms: { status: "built_in", details: { forms: 2, live: 1 }, stats: { leads30d: 31 } },
    webhooks: { status: "not_connected", details: { tokens: 0, active: 0, lastUsedAt: null }, stats: { leads30d: 0 } },
    email: { status: "built_in", details: { sender: "kyra" }, stats: {} },
  },
};

export async function stub(page: Page) {
  await stubApp(page);
  await page.route(`${API}/api/integration/${ACCOUNT}`, (route) => route.fulfill({ json: envelope({ doc: OVERVIEW }) }));
}

export async function shoot(page: Page, name: string) {
  await page.screenshot({ path: `test-results/integrations-${name}.png` });
  await page.evaluate(() => document.documentElement.classList.add("dark"));
  await page.waitForTimeout(600);
  await page.screenshot({ path: `test-results/integrations-${name}-dark.png` });
  await page.evaluate(() => document.documentElement.classList.remove("dark"));
}
