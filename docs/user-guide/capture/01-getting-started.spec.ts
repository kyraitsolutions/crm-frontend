import { expect, test } from "@playwright/test";

import { API, envelope, e2eUser, stubApp } from "../../../e2e/support/app-stubs";
import { shot } from "./shot";

test.beforeEach(async ({ page }) => {
  // Auth screens have their own light / dark switch: keep them light for print.
  await page.addInitScript(() => localStorage.setItem("_kyra-auth-mode", "light"));
});

test("sign in", async ({ page }) => {
  await page.route(`${API}/api/**`, (r) => r.fulfill({ status: 401, json: { success: false } }));
  await page.goto("/login");
  const email = page.getByPlaceholder("Enter your work email");
  await expect(email).toBeVisible({ timeout: 30_000 });
  await email.fill("you@yourcompany.com");
  await email.evaluate((el) => el.setAttribute("data-guide-keep", ""));
  await page.getByPlaceholder("Enter your password").fill("example-password");
  await shot(page, "login", {
    marks: [
      { target: page.getByRole("button", { name: /google/i }), label: "Sign in with Google" },
      { target: email, label: "Work email" },
      { target: page.getByPlaceholder("Enter your password"), label: "Password" },
      { target: page.getByText("Remember me"), label: "Remember me" },
      { target: page.getByText("Forgot password?"), label: "Forgot password" },
      { target: page.getByRole("button", { name: /^sign in$/i }), label: "Sign in" },
      { target: page.getByText("Sign in with OTP instead"), label: "One-time code" },
    ],
  });

  await page.getByText("Sign in with OTP instead").click();
  await page.waitForTimeout(800);
  await shot(page, "login-otp");
});

test("create account", async ({ page }) => {
  await page.route(`${API}/api/**`, (r) => r.fulfill({ status: 401, json: { success: false } }));
  await page.goto("/register");
  await expect(page.getByRole("heading").first()).toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(800);
  await shot(page, "register");
});

test("forgot password", async ({ page }) => {
  await page.route(`${API}/api/**`, (r) => r.fulfill({ status: 401, json: { success: false } }));
  await page.goto("/forgot-password");
  await expect(page.getByRole("heading").first()).toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(800);
  await shot(page, "forgot-password");
});

test("onboarding", async ({ page }) => {
  await stubApp(page);
  await page.route(`${API}/api/auth/me**`, (r) => r.fulfill({ json: envelope({ doc: { ...e2eUser, onboarding: false } }) }));
  await page.route(`${API}/api/organization/onboarding/draft`, (r) => r.fulfill({ json: envelope({ doc: null }) }));
  await page.goto("/on-boarding");
  await expect(page.getByRole("heading", { name: "Personal information" })).toBeVisible({ timeout: 30_000 });
  await shot(page, "onboarding-personal", {
    marks: [
      { target: page.getByRole("navigation", { name: "Workspace setup" }), label: "Setup steps" },
      { target: page.getByRole("button", { name: "Continue" }), label: "Continue (saves your progress)" },
    ],
  });
});
