import { expect, test, type Page } from "@playwright/test";
import { ACCOUNT, API, clippedContent, envelope, stubApp } from "./support/app-stubs";

// Settings › Integrations: list and Manage page at desktop / tablet / phone, light + dark.

const OVERVIEW = {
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

async function stub(page: Page) {
  await stubApp(page);
  await page.route(`${API}/api/integration/${ACCOUNT}`, (route) => route.fulfill({ json: envelope({ doc: OVERVIEW }) }));
}

async function shoot(page: Page, name: string) {
  await page.screenshot({ path: `test-results/integrations-${name}.png` });
  await page.evaluate(() => document.documentElement.classList.add("dark"));
  await page.waitForTimeout(600);
  await page.screenshot({ path: `test-results/integrations-${name}-dark.png` });
  await page.evaluate(() => document.documentElement.classList.remove("dark"));
}

for (const size of [
  { name: "desktop", width: 1440, height: 900 },
  { name: "tablet", width: 834, height: 1112 },
  { name: "phone", width: 390, height: 844 },
]) {
  test(`integrations list and manage (${size.name})`, async ({ page }) => {
    await page.setViewportSize(size);
    await stub(page);
    await page.goto("/dashboard/settings/integrations");
    const whatsapp = page.getByRole("link", { name: "WhatsApp Business" });
    await expect(whatsapp).toBeVisible({ timeout: 30_000 });
    await expect(page.getByText("+91 98765 43210 · Northstar")).toBeVisible();
    await expect(page.getByText("Zoho CRM")).toHaveCount(0);
    expect.soft(await clippedContent(page)).toEqual([]);
    await shoot(page, `list-${size.name}`);

    await whatsapp.click();
    await expect(page.getByRole("heading", { name: "WhatsApp Business" })).toBeVisible();
    await expect(page.getByRole("region", { name: "Connection" }).getByText("Northstar WABA")).toBeVisible();
    expect.soft(await clippedContent(page)).toEqual([]);
    await shoot(page, `whatsapp-${size.name}`);

    await page.goto("/dashboard/settings/integrations/exotel");
    await expect(page.getByRole("region", { name: "Coming soon" })).toBeVisible();
  });
}
