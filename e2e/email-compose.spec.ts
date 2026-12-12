import { expect, test, type Page } from "@playwright/test";

/**
 * The Gmail-style compose window, opened from a lead, at phone / tablet / desktop in light
 * and dark. Screenshots land in test-results/email-compose-*.png.
 */

// PW_CHANNEL=msedge (or chrome) runs on an installed browser when Playwright's own isn't downloaded.
if (process.env.PW_CHANNEL) test.use({ channel: process.env.PW_CHANNEL });

const ACCOUNT = "acc1";
const API = "http://localhost:3000";

const user = {
  id: 1,
  email: "e2e@kyra.test",
  firstName: "E2E",
  lastName: "User",
  profilePicture: "",
  createdAt: "",
  updatedAt: "",
  onboarding: true,
  role: { name: "ADMIN", level: 1 },
  organization: { id: "org1", name: "Kyra" },
  userProfile: { firstName: "E2E", lastName: "User", organizationName: "Kyra", accountType: "paid", profilePicture: "" },
  account: { id: ACCOUNT },
  subscription: { planId: "p", startedAt: new Date(), expiresAt: new Date() },
  permissions: ["*"],
};

const lead = {
  id: "l1",
  accountId: ACCOUNT,
  name: "Ananya Rao Venkataraman",
  email: "ananya.venkataraman@northstar-studio.example",
  phone: "+91 98765 43210",
  company: "Northstar Studio Private Limited",
  title: "Head of Marketing",
  website: "northstar-studio.example",
  stage: "qualified",
  status: "active",
  source: { name: "Web form" },
  assignedTo: { userId: "u1", firstName: "E2E", profilePicture: "" },
  tags: ["enterprise", "demo"],
  notes: [
    {
      activitySource: "phone_call",
      attachment: "",
      message: "Discussed pricing for the annual plan and a longer onboarding window for their team of forty.",
      createdBy: "1",
      createdAt: "2026-12-07T10:00:00.000Z",
    },
  ],
  emails: [],
  meta: { location: { city: "Bengaluru", country: "India" } },
  createdAt: "2026-12-01T10:00:00.000Z",
  updatedAt: "2026-12-07T10:00:00.000Z",
};

const stages = ["New", "Contacted", "Qualified", "Proposal", "Won", "Lost"].map((label, order) => ({
  _id: `s${order}`,
  key: label.toLowerCase(),
  label,
  order,
}));

const envelope = (result: unknown) => ({ success: true, responseStatusCode: 200, responseMessage: "ok", result });

async function setup(page: Page, theme: "light" | "dark") {
  const cookie = (name: string, value: string) => ({
    name,
    value: encodeURIComponent(JSON.stringify(value)),
    domain: "127.0.0.1",
    path: "/",
  });
  await page.context().addCookies([
    cookie("_pre_app_au_t*h_t/o*ke*n-pmn", "e2e-token"),
    cookie("_pre-app-account-xd-uid-pmn", ACCOUNT),
    cookie("_pre-app-account-xd-nm-pmn", "E2E"),
  ]);
  await page.addInitScript((mode) => {
    localStorage.setItem("notification_prompt_seen", "true");
    localStorage.setItem("_kyra-theme-mode", JSON.stringify(mode));
  }, theme);

  await page.route(`${API}/api/**`, (route) => route.fulfill({ json: envelope({ doc: {}, docs: [] }) }));
  await page.route(`${API}/api/auth/me**`, (route) => route.fulfill({ json: envelope({ doc: user }) }));
  await page.route(`${API}/api/account`, (route) =>
    route.fulfill({ json: envelope({ docs: [{ id: ACCOUNT, accountName: "E2E" }] }) }),
  );
  await page.route(`${API}/api/account/${ACCOUNT}/access`, (route) =>
    route.fulfill({ json: envelope({ doc: { accountId: ACCOUNT, role: "ADMIN", permissions: ["*"] } }) }),
  );
  await page.route(`${API}/api/subscription`, (route) =>
    route.fulfill({
      json: envelope({
        doc: {
          isExpired: false,
          isActive: true,
          isTrial: false,
          features: {},
          limits: {},
          usage: {},
          plan: { name: "Pro" },
          trial: { daysRemaining: 0 },
          expirationPrompt: { shouldShow: false },
        },
      }),
    }),
  );
  await page.route(`${API}/api/account/${ACCOUNT}/lead/l1/details`, (route) => route.fulfill({ json: envelope({ doc: lead }) }));
  await page.route(`${API}/api/configuration**`, (route) => route.fulfill({ json: envelope({ doc: { values: stages } }) }));
  await page.route(`${API}/api/email-marketing/${ACCOUNT}/templates**`, (route) =>
    route.fulfill({
      json: envelope({
        docs: [
          { id: "t1", name: "Pricing follow-up", subject: "Your Kyra quote", html: "<p>Hi {{name}}, here is the quote we discussed.</p>" },
          { id: "t2", name: "Demo recap", subject: "Thanks for the demo", html: "<p>Great speaking today.</p>" },
        ],
      }),
    }),
  );
  await page.route(`${API}/api/team**`, (route) =>
    route.fulfill({
      json: envelope({
        docs: [{ userId: "u1", email: "e2e@kyra.test", userProfile: { firstName: "E2E", lastName: "User" } }],
      }),
    }),
  );
}


for (const viewport of [
  { name: "phone", width: 390, height: 844 },
  { name: "tablet", width: 834, height: 1112 },
  { name: "desktop", width: 1440, height: 900 },
]) {
  for (const theme of ["light", "dark"] as const) {
    test(`compose window on ${viewport.name} (${theme})`, async ({ page }) => {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await setup(page, theme);
      await page.goto(`/dashboard/account/${ACCOUNT}/leads/l1/lead-details`);
      await expect(page.getByRole("heading", { level: 1, name: lead.name })).toBeVisible({ timeout: 30_000 });

      await page.getByRole("button", { name: /^Email$/ }).locator("visible=true").first().click();
      const win = page.getByRole("dialog", { name: `Email to ${lead.name}` });
      await expect(win).toBeVisible();
      await expect(win.getByTitle(lead.email)).toBeVisible();

      await win.getByRole("button", { name: "Cc", exact: true }).click();
      await page.keyboard.type("finance@northstar-studio.example, not-an-email,");
      await win.getByLabel("Subject").fill("Your Kyra quote for the annual plan");
      await win.locator(".ql-editor").click();
      await page.keyboard.type("Hi {{name}}, as promised here is the quote for forty seats with the longer onboarding window.");
      await win.getByRole("button", { name: "Formatting" }).click();

      // An attachment (the upload is stubbed: presigned URL, then a PUT).
      await page.route(`${API}/api/email/${ACCOUNT}/attachments`, (route) =>
        route.fulfill({ json: envelope({ doc: { uploadUrl: "https://uploads.example/put", key: `email-attachments/${ACCOUNT}/x/Quote.pdf`, contentType: "application/pdf", name: "Quote.pdf", size: 182_000 } }) }),
      );
      await page.route("https://uploads.example/**", (route) => route.fulfill({ status: 200, body: "" }));
      await win.locator('input[type="file"]').setInputFiles({ name: "Quote.pdf", mimeType: "application/pdf", buffer: Buffer.alloc(182_000) });
      await expect(win.getByText("178 KB", { exact: true })).toBeVisible();

      // Nothing inside the window may spill sideways.
      const spill = await win.evaluate((el) => {
        const right = el.getBoundingClientRect().right;
        return Array.from(el.querySelectorAll<HTMLElement>("*"))
          .filter((c) => c.getBoundingClientRect().width && c.getBoundingClientRect().right > right + 1)
          .map((c) => `${c.tagName}.${String(c.className).slice(0, 50)}`)
          .slice(0, 5);
      });
      expect(spill).toEqual([]);
      expect(await win.evaluate((el) => el.getBoundingClientRect().right)).toBeLessThanOrEqual(viewport.width);
      await page.screenshot({ path: `test-results/email-compose-${viewport.name}-${theme}.png` });

      await win.getByRole("button", { name: "Write with AI", exact: true }).click();
      await page.screenshot({ path: `test-results/email-compose-${viewport.name}-${theme}-ai.png` });
      await win.getByRole("button", { name: "Write with AI", exact: true }).click();

      await win.getByRole("button", { name: "Insert template" }).click();
      await expect(page.getByRole("option", { name: /Pricing follow-up/ })).toBeVisible();
      await page.screenshot({ path: `test-results/email-compose-${viewport.name}-${theme}-templates.png` });
      await page.keyboard.press("Escape");

      if (viewport.width >= 640) {
        await win.getByRole("button", { name: "Full screen" }).click();
        await page.screenshot({ path: `test-results/email-compose-${viewport.name}-${theme}-max.png` });
        await page.getByRole("dialog").getByRole("button", { name: "Exit full screen" }).click();
        await page.getByRole("dialog").getByRole("button", { name: "Minimise" }).click();
        await expect(page.getByRole("button", { name: "Restore" })).toBeVisible();
        await page.screenshot({ path: `test-results/email-compose-${viewport.name}-${theme}-min.png` });
      }
    });
  }
}
