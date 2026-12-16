import { expect, test } from "@playwright/test";

import { ACCOUNT, prepare } from "./demo-data";
import { shot } from "./shot";
import * as bots from "./stubs/chatbots";
import * as flows from "./stubs/chatflows";
import * as agent from "./stubs/ai-agent";
import * as forms from "./stubs/lead-forms";

test.beforeEach(async ({ page }) => prepare(page));

test("lead forms", async ({ page }) => {
  await forms.stubForms(page);
  await page.goto(`/dashboard/account/${ACCOUNT}/lead-forms`);
  await expect(page.getByRole("link", { name: "Request a demo" })).toBeVisible({ timeout: 30_000 });
  await shot(page, "lead-forms");
  await page.goto(`/dashboard/account/${ACCOUNT}/lead-forms/f1/update`);
  await page.waitForTimeout(2500);
  await page.getByRole("button", { name: "Edit Team size" }).click({ timeout: 3000 }).catch(() => {});
  await shot(page, "lead-form-builder");
  await page.goto(`/f/f1`);
  await expect(page.getByRole("heading", { name: "Request a demo" })).toBeVisible({ timeout: 30_000 });
  await shot(page, "lead-form-public");
});

test("chatbots", async ({ page }) => {
  await bots.stub(page);
  await page.goto(bots.PAGE);
  await expect(page.getByRole("heading", { name: "Chatbots" })).toBeVisible({ timeout: 30_000 });
  await shot(page, "chatbots");
  await page.goto(`${bots.PAGE}/b1/builder`);
  await expect(page.getByRole("heading", { name: "Website help" })).toBeVisible({ timeout: 30_000 });
  await shot(page, "chatbot-builder");
});

test("chatflows", async ({ page }) => {
  await flows.stub(page);
  await page.goto("/dashboard/settings/chatflows");
  await expect(page.getByRole("heading", { name: "Chatflows" })).toBeVisible({ timeout: 30_000 });
  await shot(page, "chatflows");
  await page.goto("/dashboard/settings/chatflows/f1/flow-builder");
  await page.waitForTimeout(3000);
  await shot(page, "chatflow-editor");
});

test("ai agent", async ({ page }) => {
  await agent.stub(page);
  await page.goto("/dashboard/settings/ai-agent");
  await expect(page.getByRole("heading", { name: "Aria", level: 1 })).toBeVisible({ timeout: 30_000 });
  await shot(page, "ai-agent");
  const tabs = page.getByRole("tablist").first();
  await tabs.getByRole("tab", { name: "Knowledge" }).click();
  await shot(page, "ai-agent-knowledge");
});
