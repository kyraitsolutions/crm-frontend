import { expect, test, type Page } from "@playwright/test";
import { API, clippedContent, envelope, stubApp } from "./support/app-stubs";

// Figma N1: workspace picker, accept team invitation, Terms & Privacy, at desktop / tablet / phone, light + dark.
// Screenshots: test-results/n1-*.png

const SIZES = [
  { name: "desktop", width: 1440, height: 900 },
  { name: "tablet", width: 834, height: 1112 },
  { name: "phone", width: 390, height: 844 },
];

async function shoot(page: Page, name: string) {
  expect(await clippedContent(page)).toEqual([]);
  await page.screenshot({ path: `test-results/n1-${name}-light.png`, fullPage: true });
  await page.evaluate(() => document.documentElement.classList.add("dark"));
  await page.waitForTimeout(150);
  await page.screenshot({ path: `test-results/n1-${name}-dark.png`, fullPage: true });
  await page.evaluate(() => document.documentElement.classList.remove("dark"));
}

for (const size of SIZES) {
  test.describe(size.name, () => {
    test.use({ viewport: { width: size.width, height: size.height } });

    test("workspace picker", async ({ page }) => {
      await stubApp(page);
      // No workspace chosen yet: the picker shows outside the app shell.
      await page.context().clearCookies({ name: "_pre-app-account-xd-uid-pmn" });
      await page.route(`${API}/api/account`, (route) =>
        route.fulfill({
          json: envelope({
            docs: [
              { id: "w1", accountName: "Northstar Realty", email: "sales@northstar.test" },
              { id: "w2", accountName: "Kyra Support", email: "help@kyra.test" },
              { id: "w3", accountName: "Bluebird Clinics", email: "care@bluebird.test" },
            ],
          }),
        }),
      );
      await page.route(`${API}/api/account/workspaces/summary`, (route) =>
        route.fulfill({
          json: envelope({
            docs: [
              { id: "w1", memberCount: 12, plan: "Pro", lastActiveAt: new Date().toISOString() },
              { id: "w2", memberCount: 3, plan: "Starter trial", lastActiveAt: new Date(Date.now() - 86_400_000).toISOString() },
              { id: "w3", memberCount: 1, plan: null, lastActiveAt: null },
            ],
          }),
        }),
      );
      await page.goto("/dashboard");
      await expect(page.getByRole("heading", { name: "Welcome back, Aanya" })).toBeVisible();
      await expect(page.getByText("12 members")).toBeVisible();
      await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible();
      await shoot(page, `picker-${size.name}`);
      await page.getByRole("button", { name: "Open Kyra Support" }).hover();
      await page.screenshot({ path: `test-results/n1-picker-hover-${size.name}-light.png` });
    });

    test("accept team invitation", async ({ page }) => {
      await page.route(`${API}/api/**`, (route) => route.fulfill({ status: 401, json: { success: false } }));
      await page.route(`${API}/api/invitations/check`, (route) =>
        route.fulfill({
          json: envelope({ doc: { email: "new@northstar.test", inviterName: "Riya Kapoor", workspaceName: "Northstar Realty", roleName: "Sales agent", status: "PENDING" } }),
        }),
      );
      await page.goto("/invite#token=e2e-token");
      await expect(page.getByRole("heading", { name: "Riya Kapoor invited you to Northstar Realty" })).toBeVisible();
      expect(page.url()).not.toContain("token");
      await shoot(page, `invite-${size.name}`);
    });

    test("terms and privacy", async ({ page }) => {
      await page.route(`${API}/api/**`, (route) => route.fulfill({ status: 401, json: { success: false } }));
      await page.goto("/legal");
      await expect(page.getByRole("heading", { level: 1, name: "Terms & Privacy" })).toBeVisible();
      await shoot(page, `legal-${size.name}`);
    });
  });
}
