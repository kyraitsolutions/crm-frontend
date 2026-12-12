import { expect, test, type Page } from "@playwright/test";
import { API, envelope, e2eUser, stubApp } from "./support/app-stubs";

// Full-screen shells must fit the window: the page itself never scrolls, the fixed parts
// (top bar, step list, footer, settings menu) stay whole, and only the content column scrolls.

const SIZES = [
  { name: "short laptop", width: 1280, height: 720 },
  { name: "desktop", width: 1440, height: 900 },
  { name: "tablet", width: 834, height: 1112 },
  { name: "phone", width: 390, height: 844 },
];

const pageScrolls = (page: Page) => page.evaluate(() => document.documentElement.scrollHeight > innerHeight + 1);

for (const size of SIZES) {
  test(`onboarding fits the window (${size.name})`, async ({ page }) => {
    await page.setViewportSize(size);
    await stubApp(page);
    await page.route(`${API}/api/auth/me**`, (r) => r.fulfill({ json: envelope({ doc: { ...e2eUser, onboarding: false } }) }));
    await page.route(`${API}/api/organization/onboarding/draft`, (r) => r.fulfill({ json: envelope({ doc: null }) }));
    await page.goto("/on-boarding");
    await expect(page.getByRole("heading", { name: "Personal information" })).toBeVisible({ timeout: 30_000 });

    await page.locator("[data-onboarding-scroll]").evaluate((el) => (el.scrollTop = 99_999));
    expect(await pageScrolls(page)).toBe(false);
    // Header and footer stay on screen after the form scrolls.
    await expect(page.locator("header").first()).toBeInViewport();
    await expect(page.getByRole("button", { name: "Continue" })).toBeInViewport();
    if (size.width >= 1024) {
      const nav = await page.getByRole("navigation", { name: "Workspace setup" }).boundingBox();
      expect(Math.round(nav!.y + nav!.height)).toBe(size.height); // runs to the bottom edge, no gap
      await expect(page.getByRole("button", { name: /log out/i }).last()).toBeInViewport();
    }
  });
}

for (const size of SIZES.slice(0, 2)) {
  test(`settings menu reaches its last link (${size.name})`, async ({ page }) => {
    await page.setViewportSize(size);
    await stubApp(page);
    await page.goto("/dashboard/settings/users");
    const menu = page.getByRole("navigation", { name: "Settings" });
    await expect(menu).toBeVisible({ timeout: 30_000 });
    await menu.evaluate((el) => (el.scrollTop = 99_999));
    const box = await menu.boundingBox();
    expect(box!.y + box!.height).toBeLessThanOrEqual(size.height + 1);
    await expect(menu.getByRole("link").last()).toBeInViewport();
    expect(await pageScrolls(page)).toBe(false);
  });
}

// Dashboard pages scroll inside the content area only. Positioned bits low on a long page
// (sr-only labels, hidden inputs) used to stretch the window, so scrolling ran past the shell
// into blank space with the sidebar cut short. Reproduced on Settings › WhatsApp › Opt-in.
for (const size of SIZES.slice(0, 2)) {
  test(`long dashboard page never scrolls the window (${size.name})`, async ({ page }) => {
    await page.setViewportSize(size);
    await stubApp(page);
    await page.route(`${API}/api/integration/acc1/whatsapp`, (r) =>
      r.fulfill({ json: envelope({ doc: { connected: true, data: { phoneNumberInfo: { displayPhoneNumber: "+91 98765 43210" }, businessInfo: { name: "Northstar" } } } }) }),
    );
    await page.route(`${API}/api/whatsapp/account/acc1/broadcast/optin`, (r) =>
      r.fulfill({
        json: envelope({
          doc: {
            skipOptedOutCampaigns: true,
            optOut: { keywords: Array.from({ length: 10 }, (_, i) => `stop${i}`), autoReply: true, message: "Bye" },
            optIn: { keywords: Array.from({ length: 10 }, (_, i) => `start${i}`), autoReply: true, message: "Hi" },
          },
        }),
      }),
    );
    await page.goto("/dashboard/settings/whatsapp/optin");
    await expect(page.getByRole("heading", { name: "Opt-out keywords" })).toBeVisible({ timeout: 30_000 });

    // Scroll the content to the end, then try to scroll the window too (wheel and keyboard).
    await page.locator("[data-kyra-content] > .overflow-y-auto").evaluate((el) => (el.scrollTop = 99_999));
    await page.mouse.move(size.width / 2, size.height / 2);
    await page.mouse.wheel(0, 5_000);
    await page.keyboard.press("End");
    await page.waitForTimeout(300);

    expect(await pageScrolls(page)).toBe(false);
    expect(await page.evaluate(() => scrollY)).toBe(0);
    await expect(page.getByRole("heading", { name: "Opt-in keywords" })).toBeInViewport();
    if (size.width >= 1024) {
      const sidebar = await page.locator("[data-kyra-app-shell] > aside, [data-kyra-app-shell] > nav").first().boundingBox();
      if (sidebar) expect(Math.round(sidebar.y + sidebar.height)).toBe(size.height); // runs to the bottom, no gap
    }
  });
}
