import { expect, test, type Page } from "@playwright/test";
import { ACCOUNT, API, clippedContent, envelope, stubApp } from "./support/app-stubs";

// Leads Centre: Next follow-up column and the Overdue / Today / This week filter.

const hours = (h: number) => new Date(Date.now() + h * 3_600_000).toISOString();
const lead = (id: string, name: string, followUp: { title: string; dueAt: string; fromChat?: boolean; open?: number } | null) => ({
  id,
  name,
  email: `${name.split(" ")[0].toLowerCase()}@example.com`,
  phone: "+919876543210",
  stage: "new",
  status: "active",
  source: { name: "whatsapp" },
  owner: { id: "u1", name: "Neha Gupta" },
  assignedTo: "u1",
  score: 64,
  createdAt: "2026-12-04T10:00:00.000Z",
  updatedAt: "2026-12-08T08:00:00.000Z",
  nextFollowUp: followUp && { id: `t-${id}`, fromChat: false, open: 1, ...followUp },
});
const LEADS = [
  lead("l1", "Priya Sharma", { title: "Send the price list", dueAt: hours(-26), fromChat: true, open: 2 }),
  lead("l2", "Rahul Verma", { title: "Call back about the demo", dueAt: hours(2) }),
  lead("l3", "Ananya Iyer", { title: "Share the proposal", dueAt: hours(50) }),
  lead("l4", "Vikram Rao", null),
];

async function stubLeads(page: Page, bodies: Record<string, unknown>[]) {
  await stubApp(page);
  await page.route(`${API}/api/account/${ACCOUNT}/leads`, async (route) => {
    const body = route.request().postDataJSON() as Record<string, unknown>;
    bodies.push(body);
    const docs = body.followUp === "overdue" ? LEADS.slice(0, 1) : LEADS;
    await route.fulfill({
      json: envelope({
        docs,
        pagination: { totalDocs: docs.length, totalPages: 1 },
        counts: { status: { active: 4 }, followUp: { overdue: 1, today: 1, week: 2 } },
        summary: { total: 4, byStatus: { active: 4 }, byStage: { new: 4 } },
      }),
    });
  });
}

for (const size of [
  { name: "desktop", width: 1440, height: 900 },
  { name: "tablet", width: 834, height: 1112 },
  { name: "phone", width: 390, height: 844 },
]) {
  test(`next follow-up column and filter (${size.name})`, async ({ page }) => {
    const bodies: Record<string, unknown>[] = [];
    await page.setViewportSize(size);
    await stubLeads(page, bodies);
    await page.goto(`/dashboard/account/${ACCOUNT}/leads`);
    const group = page.getByRole("radiogroup", { name: "Follow-ups due" });
    await expect(group).toBeVisible({ timeout: 30_000 });
    await expect(page.getByText("Send the price list").locator("visible=true").first()).toBeVisible();
    await expect(page.getByText(/^Overdue · /).locator("visible=true").first()).toBeVisible();
    await page.screenshot({ path: `test-results/leads-followups-${size.name}.png` });
    expect.soft(await clippedContent(page)).toEqual([]);

    await group.getByRole("radio", { name: /Overdue/ }).click();
    await expect(page).toHaveURL(/due=overdue/);
    await expect.poll(() => bodies.at(-1)?.followUp).toBe("overdue");
    await expect(page.getByText("Rahul Verma").locator("visible=true")).toHaveCount(0);
    await page.evaluate(() => document.documentElement.classList.add("dark"));
    await page.waitForTimeout(600); // let colour transitions finish
    await page.screenshot({ path: `test-results/leads-followups-${size.name}-dark.png` });
  });
}
