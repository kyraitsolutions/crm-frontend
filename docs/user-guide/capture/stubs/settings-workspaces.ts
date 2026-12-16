// Generated from e2e/settings-workspaces.spec.ts (data and stubs only). Re-run gen-stubs to refresh.
/* eslint-disable */
// @ts-nocheck
import { expect, test, type Page } from "@playwright/test";
import { ACCOUNT, API, clippedContent, envelope, growToContent, stubApp } from "../../../../e2e/support/app-stubs";

// Settings › Workspaces (cards like the N1 workspace picker) at desktop / tablet / phone, light + dark.
// Screenshots: test-results/workspaces-*.png

export const SIZES = [
  { name: "desktop", width: 1440, height: 900 },
  { name: "tablet", width: 834, height: 1112 },
  { name: "phone", width: 390, height: 844 },
];

export async function stub(page: Page) {
  await stubApp(page);
  await page.route(`${API}/api/account`, (route) =>
    route.fulfill({
      json: envelope({
        docs: [
          { id: ACCOUNT, accountName: "Northstar", email: "sales@northstar.test", status: "active", createdAt: "2026-01-01T00:00:00.000Z" },
          { id: "w2", accountName: "Kyra Support", email: "help@kyra.test", status: "active", createdAt: "2026-02-01T00:00:00.000Z" },
          { id: "w3", accountName: "Bluebird Clinics Pvt Ltd", email: "care.team@bluebird-clinics.test", status: "active", createdAt: "2026-03-01T00:00:00.000Z" },
        ],
      }),
    }),
  );
  await page.route(`${API}/api/account/workspaces/summary`, (route) =>
    route.fulfill({
      json: envelope({
        docs: [
          { id: ACCOUNT, memberCount: 12, plan: "Pro", lastActiveAt: new Date().toISOString() },
          { id: "w2", memberCount: 3, plan: "Pro", lastActiveAt: new Date(Date.now() - 3 * 86_400_000).toISOString() },
          { id: "w3", memberCount: 1, plan: "Pro", lastActiveAt: null },
        ],
      }),
    }),
  );
}

export async function shoot(page: Page, name: string, width: number) {
  await growToContent(page, width);
  expect(await clippedContent(page)).toEqual([]);
  await page.screenshot({ path: `test-results/workspaces-${name}-light.png`, fullPage: true });
  await page.evaluate(() => document.documentElement.classList.add("dark"));
  await page.waitForTimeout(150);
  await page.screenshot({ path: `test-results/workspaces-${name}-dark.png`, fullPage: true });
  await page.evaluate(() => document.documentElement.classList.remove("dark"));
}
