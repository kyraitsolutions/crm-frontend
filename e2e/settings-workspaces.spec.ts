import { expect, test, type Page } from "@playwright/test";
import { ACCOUNT, API, clippedContent, envelope, growToContent, stubApp } from "./support/app-stubs";

// Settings › Workspaces (cards like the N1 workspace picker) at desktop / tablet / phone, light + dark.
// Screenshots: test-results/workspaces-*.png

const SIZES = [
  { name: "desktop", width: 1440, height: 900 },
  { name: "tablet", width: 834, height: 1112 },
  { name: "phone", width: 390, height: 844 },
];

async function stub(page: Page) {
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

async function shoot(page: Page, name: string, width: number) {
  await growToContent(page, width);
  expect(await clippedContent(page)).toEqual([]);
  await page.screenshot({ path: `test-results/workspaces-${name}-light.png`, fullPage: true });
  await page.evaluate(() => document.documentElement.classList.add("dark"));
  await page.waitForTimeout(150);
  await page.screenshot({ path: `test-results/workspaces-${name}-dark.png`, fullPage: true });
  await page.evaluate(() => document.documentElement.classList.remove("dark"));
}

for (const size of SIZES) {
  test.describe(size.name, () => {
    test.use({ viewport: { width: size.width, height: size.height } });

    test("list, create and delete dialogs", async ({ page }) => {
      await stub(page);
      await page.goto("/dashboard/settings/workspace");
      await expect(page.getByRole("heading", { name: "Workspaces" })).toBeVisible();
      await expect(page.getByText("12 members")).toBeVisible();
      await shoot(page, `list-${size.name}`, size.width);

      await page.getByRole("button", { name: "Create workspace" }).click();
      const dialog = page.getByRole("dialog");
      await dialog.getByRole("button", { name: "Create workspace" }).click();
      await expect(dialog.getByText(/Enter a workspace name/)).toBeVisible();
      await page.waitForTimeout(300);
      await page.screenshot({ path: `test-results/workspaces-create-${size.name}-light.png` });
      await page.keyboard.press("Escape");

      await page.getByRole("button", { name: "Delete Kyra Support" }).click();
      await page.getByLabel(/to confirm/).fill("Kyra Support");
      await expect(page.getByRole("button", { name: "Delete workspace" })).toBeEnabled();
      await page.waitForTimeout(300);
      await page.screenshot({ path: `test-results/workspaces-delete-${size.name}-light.png` });
    });

    // Dialogs in dark mode use the saved preference (toggling the class by hand is undone when a dialog opens).
    test("dialogs in dark mode", async ({ page }) => {
      await stub(page);
      await page.addInitScript(() => localStorage.setItem("_kyra-theme-mode", JSON.stringify("dark")));
      await page.goto("/dashboard/settings/workspace");
      await page.getByRole("button", { name: "Create workspace" }).click();
      await page.getByRole("dialog").getByRole("button", { name: "Create workspace" }).click();
      await page.waitForTimeout(300);
      await page.screenshot({ path: `test-results/workspaces-create-${size.name}-dark.png` });
      await page.keyboard.press("Escape");
      await page.getByRole("button", { name: "Delete Northstar" }).click();
      await expect(page.getByText(/Open another workspace first/)).toBeVisible();
      await page.waitForTimeout(300);
      await page.screenshot({ path: `test-results/workspaces-delete-blocked-${size.name}-dark.png` });
    });
  });
}
