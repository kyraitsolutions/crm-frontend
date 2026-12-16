// Generated from e2e/email-templates.spec.ts (data and stubs only). Re-run gen-stubs to refresh.
/* eslint-disable */
// @ts-nocheck
import { expect, test, type Page } from "@playwright/test";
import { ACCOUNT, API, clippedContent, envelope, growToContent, stubApp } from "../../../../e2e/support/app-stubs";

// Email marketing › Templates: key numbers, category tabs, results per template, preview sheet,
// delete dialog. Light + dark, desktop + phone.

export const html = (title: string, colour: string) =>
  `<div style="font-family:Arial;padding:24px"><h1 style="color:${colour};margin:0 0 12px">${title}</h1><p>Hi {{firstName}}, here is something for you.</p><p><a href="#" style="background:${colour};color:#fff;padding:10px 16px;border-radius:6px;text-decoration:none">Shop now</a></p></div>`;

export const stats = (campaigns: number, sent: number, opened: number, clicked: number) => ({
  campaigns,
  sent,
  delivered: Math.round(sent * 0.97),
  opened,
  clicked,
  bounced: Math.round(sent * 0.02),
  unsubscribed: Math.round(sent * 0.004),
  openRate: sent ? Math.round((opened / Math.round(sent * 0.97)) * 1000) / 10 : null,
  clickRate: sent ? Math.round((clicked / Math.round(sent * 0.97)) * 1000) / 10 : null,
});

export const TEMPLATES = [
  {
    id: "t1",
    name: "Diwali offer",
    subject: "20% off this Diwali, {{firstName}}",
    category: "offer",
    status: "active",
    html: html("Diwali sale", "#e11d48"),
    updatedAt: "2026-12-10T10:00:00.000Z",
    lastUsedAt: "2026-12-08T10:00:00.000Z",
    stats: stats(3, 2400, 1010, 190),
    automations: [],
  },
  {
    id: "t2",
    name: "Welcome to Studio North",
    subject: "Welcome aboard",
    category: "welcome",
    status: "active",
    html: html("Welcome!", "#0ea5e9"),
    updatedAt: "2026-12-05T10:00:00.000Z",
    lastUsedAt: "2026-12-11T09:00:00.000Z",
    stats: stats(1, 640, 330, 61),
    automations: [{ id: "a1", name: "New lead welcome", status: "active" }],
  },
  {
    id: "t3",
    name: "December newsletter",
    subject: "What's new this month",
    category: "newsletter",
    status: "draft",
    html: html("December news", "#7c3aed"),
    updatedAt: "2026-12-11T15:00:00.000Z",
    lastUsedAt: null,
    stats: stats(0, 0, 0, 0),
    automations: [],
  },
];

export async function stub(page: Page) {
  await stubApp(page);
  await page.route(`${API}/api/subscription`, (route) =>
    route.fulfill({
      json: envelope({
        doc: { isExpired: false, isActive: true, features: { EMAIL_MARKETING: true }, limits: {}, usage: {}, plan: { name: "Pro" }, trial: { daysRemaining: 0 }, expirationPrompt: { shouldShow: false } },
      }),
    }),
  );
  await page.route(`${API}/api/email-marketing/${ACCOUNT}/templates`, (route) => route.fulfill({ json: envelope({ docs: TEMPLATES }) }));
}

export async function shoot(page: Page, name: string, width: number, grow = true) {
  if (grow) await growToContent(page, width);
  await page.screenshot({ path: `test-results/email-templates-${name}.png` });
  await page.evaluate(() => document.documentElement.classList.add("dark"));
  await page.waitForTimeout(500);
  await page.screenshot({ path: `test-results/email-templates-${name}-dark.png` });
  await page.evaluate(() => document.documentElement.classList.remove("dark"));
}
