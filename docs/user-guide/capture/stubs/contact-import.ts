// Generated from e2e/contact-import.spec.ts (data and stubs only). Re-run gen-stubs to refresh.
/* eslint-disable */
// @ts-nocheck
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page, type Route } from "@playwright/test";

export const ACCOUNT = "acc1";
export const JOB = "job-1";
export const API = "http://localhost:3000";

export const user = {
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
  userProfile: {
    firstName: "E2E",
    lastName: "User",
    organizationName: "Kyra",
    accountType: "paid",
    profilePicture: "",
  },
  account: { id: ACCOUNT },
  subscription: { planId: "p", startedAt: new Date(), expiresAt: new Date() },
  permissions: ["contacts.import"],
};

export const config = {
  limits: { maxFileBytes: 1024 * 1024, maxRows: 500, allowedTypes: [".csv", ".xlsx"] },
  fields: [
    { key: "name", label: "Name", type: "string", allowedTransforms: ["none", "trim"], identityKey: false },
    { key: "phone", label: "Phone", type: "string", allowedTransforms: ["none", "trim"], identityKey: true },
    { key: "email", label: "Email", type: "string", allowedTransforms: ["none", "lowercase"], identityKey: true },
    { key: "ignore", label: "Ignore", type: "none", allowedTransforms: ["none"], identityKey: false },
  ],
  policies: [
    { key: "skip", description: "Leave existing contacts unchanged." },
    { key: "update", description: "Overwrite mapped fields." },
    { key: "merge", description: "Fill empty fields only." },
  ],
  merge: { emptyOnly: ["name"], tags: ["union"], allowStatusUpgrade: false },
  consentText: { version: "import-consent-v1", text: "I confirm these contacts consented." },
  defaultCountry: { code: null, source: "none" },
};

export function envelope(doc: unknown, status = 200) {
  return { success: true, responseStatusCode: status, responseMessage: "ok", result: { doc } };
}

export function jobDoc(status: string, extra: Record<string, unknown> = {}) {
  return {
    id: JOB,
    status,
    file: { fileName: "contacts.csv", mimeType: "text/csv", byteSize: 40, key: "uploads/source.csv" },
    processed: extra.processed ?? 0,
    total: extra.total ?? 2,
    percent: extra.percent ?? 0,
    totals: extra.totals ?? { processed: 0, inserted: 0, updated: 0, skipped: 0, failed: 0, duplicates: 0 },
    rowErrorPreview: extra.rowErrorPreview ?? [],
    timestamps: { createdAt: "2026-01-01", updatedAt: "2026-01-01" },
    errorReportAvailable: extra.errorReportAvailable ?? false,
    ...extra,
  };
}

export async function seedAuth(page: Page) {
  await page.context().addCookies([
    {
      name: "_pre_app_au_t*h_t/o*ke*n-pmn",
      value: encodeURIComponent(JSON.stringify("e2e-token")),
      domain: "127.0.0.1",
      path: "/",
    },
    {
      name: "_pre-app-account-xd-uid-pmn",
      value: encodeURIComponent(JSON.stringify(ACCOUNT)),
      domain: "127.0.0.1",
      path: "/",
    },
    {
      name: "_pre-app-account-xd-nm-pmn",
      value: encodeURIComponent(JSON.stringify("E2E")),
      domain: "127.0.0.1",
      path: "/",
    },
  ]);
}

export async function stubShell(page: Page) {
  await page.route(`${API}/api/**`, async (route) => {
    await route.fulfill({
      json: { success: true, responseStatusCode: 200, responseMessage: "ok", result: { doc: {}, docs: [] } },
    });
  });
  await page.route(`${API}/api/auth/me**`, async (route) => {
    await route.fulfill({ json: envelope(user) });
  });
  await page.route(`${API}/api/account`, async (route) => {
    if (route.request().method() === "GET") {
      await route.fulfill({
        json: { success: true, responseStatusCode: 200, result: { docs: [{ id: ACCOUNT, accountName: "E2E" }] } },
      });
      return;
    }
    await route.fallback();
  });
  await page.route(`${API}/api/account/${ACCOUNT}/access`, async (route) => {
    await route.fulfill({
      json: envelope({ accountId: ACCOUNT, role: "ADMIN", permissions: ["*", "contacts.import"] }),
    });
  });
  await page.route(`${API}/api/subscription`, async (route) => {
    await route.fulfill({
      json: envelope({
        isExpired: false,
        isActive: true,
        isTrial: false,
        features: {},
        limits: {},
        usage: {},
        plan: { name: "Pro" },
        trial: { daysRemaining: 0 },
        expirationPrompt: { shouldShow: false },
      }),
    });
  });
}

export async function checkA11y(page: Page) {
  const results = await new AxeBuilder({ page })
    .include('[data-testid="contact-import"]')
    .disableRules(["color-contrast"])
    .analyze();
  expect(results.violations, JSON.stringify(results.violations, null, 2)).toEqual([]);
}
