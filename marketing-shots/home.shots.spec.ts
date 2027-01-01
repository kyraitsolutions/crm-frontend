import { expect, test } from "@playwright/test";
import { ACCOUNT, stubApp } from "../e2e/support/app-stubs";
import { stubCampaign, stubFlow, stubInbox, stubLeads } from "./demo-data";
import { aspectOf, capture, focusClip, HOME, inside, pageArea } from "./shots-helpers";

// Home page showcase tabs: 1600 × 1000 close-ups in product-website/public/images/home/.

const A = aspectOf(HOME);

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await stubApp(page);
});

test("showcase-inbox", async ({ page }) => {
  await stubInbox(page);
  await page.setViewportSize({ width: 1040, height: 900 });
  await page.goto(`/dashboard/account/${ACCOUNT}/live-chat?conversation=c1`);
  await expect(page.getByText("tomorrow around 11").last()).toBeVisible({ timeout: 30_000 });
  // The list and the open chat: from the Inbox title to the newest message.
  await capture(page, "home/showcase-inbox.webp", HOME, async () =>
    focusClip(page, [page.getByRole("heading", { name: "Inbox" }), page.getByRole("button", { name: "More chat actions" }), page.getByText("tomorrow around 11").last()], A, { pad: 20, maxWidth: 820, within: await pageArea(page) }),
    { bottom: true },
  );
});

test("showcase-leads", async ({ page }) => {
  await stubLeads(page);
  await page.goto(`/dashboard/account/${ACCOUNT}/leads`);
  await expect(page.getByRole("link", { name: "Priya Raman" })).toBeVisible({ timeout: 30_000 });
  // Only the Leads table: toolbar, header and rows, fading out right and below.
  await capture(page, "home/showcase-leads.webp", HOME, async () =>
    focusClip(page, [page.getByRole("heading", { name: /^Leads/, level: 2 }), page.getByRole("columnheader", { name: /Next follow-up/ }), page.getByRole("link", { name: "Neha Kapoor" })], A, { pad: 24, grow: "end", maxWidth: 820, within: await inside(page, page.getByRole("region", { name: "Leads" })) }),
    { right: true, bottom: true },
  );
});

test("showcase-chatbot", async ({ page }) => {
  await stubFlow(page);
  await page.goto("/dashboard/settings/chatflows/f1/flow-builder");
  await expect(page.getByText("Appointment booking").first()).toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(1500);
  // Only the flow: every node, a little air around them.
  await capture(page, "home/showcase-chatbot.webp", HOME, () => focusClip(page, [".react-flow__node"], A, { pad: 40, maxWidth: 820 }));
});

test("showcase-campaigns", async ({ page }) => {
  await stubCampaign(page);
  await page.setViewportSize({ width: 1000, height: 900 });
  await page.goto(`/dashboard/account/${ACCOUNT}/broadcast/whatsapp/campaigns/c1`);
  await expect(page.getByText("messages sent")).toBeVisible({ timeout: 30_000 });
  // Campaign title, the funnel and the failure reasons; recipients fade out below.
  await capture(page, "home/showcase-campaigns.webp", HOME, async () =>
    focusClip(page, [page.getByRole("heading", { name: "Diwali offer 2026" }), page.getByText("Est. cost")], A, { pad: 24, grow: "end", maxWidth: 820, within: await pageArea(page) }),
    { bottom: true, color: "#F9FAFB" },
  );
});
