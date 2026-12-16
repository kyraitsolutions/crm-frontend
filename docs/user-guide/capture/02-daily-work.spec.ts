import { expect, test } from "@playwright/test";

import { ACCOUNT, stubDemo } from "./demo-data";
import { shot } from "./shot";

const inAccount = (p = "") => `/dashboard/account/${ACCOUNT}${p}`;

test("dashboard", async ({ page }) => {
  await stubDemo(page);
  await page.goto(inAccount());
  await expect(page.getByRole("heading", { level: 1, name: "Dashboard" })).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText("1,248").first()).toBeVisible();
  await shot(page, "dashboard", {
    marks: [
      { target: page.getByRole("navigation", { name: "Main" }), label: "Main menu" },
      { target: page.getByPlaceholder(/Search pages/), label: "Search (Ctrl K)" },
      { target: page.getByRole("radiogroup").first(), label: "Date range" },
      { target: page.locator("section[aria-label='Key numbers']"), label: "Key numbers" },
    ],
  });

  await page.getByRole("button", { name: /Dashboard dates/ }).click();
  await page.waitForTimeout(500);
  await shot(page, "date-range-picker");
  await page.keyboard.press("Escape");

  // Scroll down to show the charts and lists.
  await page.locator("[data-kyra-content]").evaluate((el) => {
    let s: HTMLElement | null = el as HTMLElement;
    while (s && s.scrollHeight <= s.clientHeight + 1) s = s.parentElement;
    s?.scrollBy(0, 640);
  });
  await shot(page, "dashboard-lower");
});

test("search and notifications", async ({ page }) => {
  await stubDemo(page);
  await page.goto(inAccount("/leads"));
  await expect(page.getByRole("radiogroup", { name: "Follow-ups due" })).toBeVisible({ timeout: 30_000 });
  const input = page.getByPlaceholder(/Search pages/);
  await input.click();
  await input.pressSequentially("pri", { delay: 80 });
  await expect(page.getByRole("option", { name: /Priya Raman/ })).toBeVisible();
  await page.waitForTimeout(400);
  await shot(page, "search", { keepFocus: true });
  await page.keyboard.press("Escape");
  await input.fill("");

  await page.getByRole("button", { name: /notifications/i }).first().click();
  await expect(page.getByText("New lead from WhatsApp")).toBeVisible();
  await shot(page, "notifications-bell");
});

test("leads centre", async ({ page }) => {
  await stubDemo(page);
  await page.goto(inAccount("/leads"));
  await expect(page.getByRole("radiogroup", { name: "Follow-ups due" })).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText("Send the price list").first()).toBeVisible();
  await shot(page, "leads", {
    marks: [
      { target: page.getByText("Total leads", { exact: false }).first(), label: "Summary cards (click to filter)" },
      { target: page.getByPlaceholder(/Search name, email/), label: "Search leads" },
      { target: page.getByRole("button", { name: /^Filters/ }).first(), label: "Filters" },
      { target: page.getByRole("radiogroup", { name: "Follow-ups due" }), label: "Follow-ups due" },
      { target: page.getByRole("button", { name: /Download report/ }), label: "PDF report" },
      { target: page.getByRole("button", { name: /Import CSV/ }).or(page.getByRole("link", { name: /Import CSV/ })), label: "Import from a file" },
      { target: page.getByRole("button", { name: /Add lead/ }).or(page.getByRole("link", { name: /Add lead/ })), label: "Add a lead" },
    ],
  });

  await page.getByRole("button", { name: /^Filters/ }).first().click();
  await page.waitForTimeout(500);
  await shot(page, "leads-filters");
  await page.keyboard.press("Escape");

  await page.getByRole("checkbox").nth(1).click();
  await page.getByRole("checkbox").nth(2).click();
  await shot(page, "leads-bulk");
});

test("add lead", async ({ page }) => {
  await stubDemo(page);
  await page.goto(inAccount("/leads/create"));
  await page.waitForTimeout(3000);
  await shot(page, "lead-add");
});

test("lead details", async ({ page }) => {
  await stubDemo(page);
  await page.goto(inAccount("/leads/l1/lead-details"));
  await expect(page.getByRole("heading", { level: 1, name: "Priya Raman" })).toBeVisible({ timeout: 30_000 });
  await page.getByRole("tab", { name: /Notes/ }).first().click();
  await shot(page, "lead-detail", {
    marks: [
      { target: page.getByRole("button", { name: /^WhatsApp$/ }).or(page.getByRole("link", { name: /^WhatsApp$/ })), label: "Quick actions" },
      { target: page.getByRole("list", { name: "Lead stage" }), label: "Stage bar (click to move)" },
      { target: page.getByText("Contact info").first(), label: "Details (click a field to edit)" },
      { target: page.getByPlaceholder(/Write a note/), label: "Add a note" },
    ],
  });
});

test("inbox", async ({ page }) => {
  await stubDemo(page);
  await page.goto(inAccount("/live-chat?conversation=c1"));
  await expect(page.getByText("Can you share the pricing for the annual plan?").last()).toBeVisible({ timeout: 30_000 });
  await shot(page, "inbox", {
    marks: [
      { target: page.getByPlaceholder("Search conversations"), label: "Search chats" },
      { target: page.getByRole("button", { name: /^Expiring/ }).or(page.getByRole("radio", { name: /^Expiring/ })).or(page.getByRole("tab", { name: /^Expiring/ })), label: "Reply-window filter" },
      { target: page.getByText(/^20h left$/).first(), label: "24-hour window countdown" },
      { target: page.getByRole("textbox", { name: "Message" }), label: "Reply box" },
      { target: page.getByRole("complementary", { name: "Contact profile" }), label: "Customer profile, lead and follow-ups" },
    ],
  });
});
