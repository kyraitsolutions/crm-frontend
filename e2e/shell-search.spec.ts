import { expect, test } from "@playwright/test";

import { ACCOUNT, API, envelope, stubApp } from "./support/app-stubs";

/**
 * Shell: sidebar sections, the Ctrl K search window and avatar contrast for every brand
 * colour in light and dark. Screenshots go to test-results/shell-*.png.
 * Run: npm run test:e2e -- e2e/shell-search.spec.ts
 */

if (process.env.PW_CHANNEL) test.use({ channel: process.env.PW_CHANNEL });

const offsets: Record<string, string> = { "Europe/London": "+00:00", "Asia/Kolkata": "+05:30", "America/New_York": "-05:00" };

const BRANDS = ["pink", "green", "forest", "red", "orange", "blue", "indigo", "violet", "teal", "amber"];

async function open(page: import("@playwright/test").Page) {
  await page.setViewportSize({ width: 1440, height: 900 });
  await stubApp(page);
  await page.route(`${API}/api/account/${ACCOUNT}/search**`, (route) =>
    route.fulfill({
      json: envelope({
        doc: { leads: [{ _id: "l1", name: "Priya Shah", email: "priya@example.com", company: "Acme" }], contacts: [{ _id: "c1", name: "Ravi Kumar", phone: "+91 98765 43210" }] },
      }),
    }),
  );
  await page.goto(`/dashboard/account/${ACCOUNT}/leads`);
  await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible({ timeout: 30_000 });
}

test("sidebar keeps Automation and Channels apart; set-up pages are in Settings only", async ({ page }) => {
  await open(page);
  const nav = page.getByRole("navigation").first();
  await expect(nav.getByText("Automation", { exact: true })).toBeVisible();
  const channels = nav.getByRole("link", { name: "Channels" }).or(nav.getByRole("button", { name: "Channels" })).first();
  await channels.scrollIntoViewIfNeeded();
  await expect(channels).toBeVisible();
  await expect(nav.getByRole("link", { name: "AI Agent" })).toBeAttached();
  await expect(nav.getByRole("link", { name: "Chatbots" })).toBeVisible();
  await expect(nav.getByRole("link", { name: "Integrations" })).toHaveCount(0);
  await expect(nav.getByRole("link", { name: "Webhooks" })).toHaveCount(0);
  await page.screenshot({ path: "test-results/shell-sidebar.png" });
});

test("search is a box in the top bar; Ctrl K focuses it and results drop down under it", async ({ page }) => {
  await open(page);
  const input = page.getByPlaceholder(/Search pages/);
  await expect(input).toBeVisible();
  await page.keyboard.press("Control+k");
  await expect(input).toBeFocused();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await input.fill("webhooks");
  await expect(page.getByRole("option", { name: /Webhooks/ })).toBeVisible();
  await input.fill("pri");
  await expect(page.getByRole("option", { name: /Priya Shah/ })).toBeVisible();
  await expect(page.getByRole("option", { name: /Ravi Kumar/ })).toBeVisible();
  // The list sits right under the box.
  const boxRect = (await input.boundingBox())!;
  const listRect = (await page.getByRole("option", { name: /Priya Shah/ }).boundingBox())!;
  expect(listRect.y).toBeGreaterThan(boxRect.y + boxRect.height);
  await page.screenshot({ path: "test-results/shell-search.png" });
  await page.evaluate(() => document.documentElement.classList.add("dark"));
  await page.waitForTimeout(400);
  await page.screenshot({ path: "test-results/shell-search-dark.png" });
  await page.keyboard.press("Escape");
  await expect(page.getByRole("option", { name: /Priya Shah/ })).toBeHidden();
  await page.screenshot({ path: "test-results/shell-topbar-dark.png", clip: { x: 0, y: 0, width: 1440, height: 64 } });
});

test("phones: the search icon opens the box across the top bar", async ({ page }) => {
  await open(page);
  await page.setViewportSize({ width: 390, height: 844 });
  const input = page.getByPlaceholder(/Search pages/);
  await expect(input).toBeHidden();
  await page.getByRole("button", { name: "Search" }).click();
  await expect(input).toBeFocused();
  await input.fill("lead");
  await expect(page.getByRole("option").first()).toBeVisible();
  const list = (await page.getByRole("listbox").boundingBox())!;
  expect(list.x).toBeGreaterThanOrEqual(0);
  expect(list.x + list.width).toBeLessThanOrEqual(391);
  await page.screenshot({ path: "test-results/shell-search-phone.png" });
  await page.getByRole("button", { name: "Close search" }).click();
  await expect(input).toBeHidden();
});

for (const [phase, hour, text, zone] of [
  ["dawn", 6, "Good morning", "Europe/London"],
  ["morning", 9, "Good morning", "Asia/Kolkata"],
  ["afternoon", 14, "Good afternoon", "Europe/London"],
  ["evening", 18, "Good evening", "Asia/Kolkata"],
  ["night", 23, "Good evening", "America/New_York"],
] as const) {
  test.describe(`${zone}`, () => {
    test.use({ timezoneId: zone });
    test(`greeting, glow and icon at ${hour}:00 local time (${phase})`, async ({ page }) => {
      await page.clock.setFixedTime(new Date(`2026-12-09T${String(hour).padStart(2, "0")}:30:00${offsets[zone]}`));
      await open(page);
      const header = page.locator("header.ky-daylight");
      await expect(header).toHaveAttribute("data-day", phase);
      await expect(header.getByText(text)).toBeVisible();
      await expect(header.locator(`svg[data-phase=${phase}]`)).toBeVisible();
      await page.screenshot({ path: `test-results/shell-greeting-${phase}.png`, clip: { x: 264, y: 0, width: 560, height: 64 } });
      await page.evaluate(() => document.documentElement.classList.add("dark"));
      await page.waitForTimeout(400);
      await page.screenshot({ path: `test-results/shell-greeting-${phase}-dark.png`, clip: { x: 264, y: 0, width: 560, height: 64 } });
    });
  });
}

test("profile avatar is readable on every brand colour, light and dark", async ({ page }) => {
  await open(page);
  const avatar = page.locator("header span.rounded-full", { hasText: /^AS$/ }).first();
  await expect(avatar).toBeVisible();
  const ratios: string[] = [];
  for (const dark of [false, true]) {
    for (const brand of BRANDS) {
      await page.evaluate(
        ([b, d]) => {
          document.documentElement.setAttribute("data-brand", b as string);
          document.documentElement.classList.toggle("dark", d as boolean);
        },
        [brand, dark],
      );
      await page.waitForTimeout(350);
      const ratio = await avatar.evaluate((el) => {
        const rgb = (c: string) => (c.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number);
        const lum = ([r, g, b]: number[]) => {
          const f = (v: number) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
          return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
        };
        const s = getComputedStyle(el);
        const [a, b] = [lum(rgb(s.backgroundColor)), lum(rgb(s.color))].sort((x, y) => y - x);
        return (a + 0.05) / (b + 0.05);
      });
      if (ratio < 4.5) ratios.push(`${brand}${dark ? " (dark)" : ""}: ${ratio.toFixed(2)}`);
    }
  }
  expect(ratios, ratios.join("\n")).toEqual([]);
});
