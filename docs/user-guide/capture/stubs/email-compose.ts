// Generated from e2e/email-compose.spec.ts (data and stubs only). Re-run gen-stubs to refresh.
/* eslint-disable */
// @ts-nocheck
import { expect, test, type Page } from "@playwright/test";

/**
 * The Gmail-style compose window, opened from a lead, at phone / tablet / desktop in light
 * and dark. Screenshots land in test-results/email-compose-*.png.
 */

// PW_CHANNEL=msedge (or chrome) runs on an installed browser when Playwright's own isn't downloaded.


export const ACCOUNT = "acc1";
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
  userProfile: { firstName: "E2E", lastName: "User", organizationName: "Kyra", accountType: "paid", profilePicture: "" },
  account: { id: ACCOUNT },
  subscription: { planId: "p", startedAt: new Date(), expiresAt: new Date() },
  permissions: ["*"],
};

export const lead = {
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

export const stages = ["New", "Contacted", "Qualified", "Proposal", "Won", "Lost"].map((label, order) => ({
  _id: `s${order}`,
  key: label.toLowerCase(),
  label,
  order,
}));

export const envelope = (result: unknown) => ({ success: true, responseStatusCode: 200, responseMessage: "ok", result });

export async function setup(page: Page, theme: "light" | "dark") {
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

