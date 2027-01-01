import { expect, test, type Page } from "@playwright/test";
import { ACCOUNT, API, envelope, stubApp } from "../e2e/support/app-stubs";
import { leadRows, stubTeam } from "./demo-data";
import { blurPersonalDetails, tidy } from "./shots-helpers";
import { splitView } from "./split-view";
import { CLINIC, openSite, reply, SHOP, startChat, WIDGET_BROWSER, type Bot, type SiteKind } from "./widget-site";

// step-5 of /product/website-chatbot and /product/ai-chatbot: the chat on the website, and the
// lead it created arriving in Kyra's Leads list. Fake data only.

test.use(WIDGET_BROWSER);

type Case = {
  file: string;
  site: SiteKind;
  bot: Bot;
  accent: string;
  talk: (page: Page, chat: ReturnType<Page["frameLocator"]>) => Promise<void>;
  lead: { name: string; company: string; email: string; phone: string };
};

const CASES: Case[] = [
  {
    file: "products/website-chatbot/step-5.webp",
    site: "dental",
    bot: CLINIC,
    accent: "#0F766E",
    talk: async (page, chat) => {
      await chat.getByRole("button", { name: "Book appointment" }).click();
      await reply(page, chat, "What's your name?", "Priya Raman");
      await reply(page, chat, "best number to reach you", "98765 43210");
      await expect(chat.getByText("Our team will call you")).toBeVisible({ timeout: 15_000 });
    },
    lead: { name: "Priya Raman", company: "", email: "", phone: "+91 98765 43210" },
  },
  {
    file: "products/ai-chatbot/step-5.webp",
    site: "plants",
    bot: SHOP,
    accent: "#15803D",
    talk: async (page, chat) => {
      await reply(page, chat, "What can I help you with today?", "Do you deliver to Pune?");
      await reply(page, chat, "Share your email", "rohan.k@example.com");
      await expect(chat.getByText("Check your inbox")).toBeVisible({ timeout: 15_000 });
    },
    lead: { name: "Rohan Kulkarni", company: "", email: "rohan.k@example.com", phone: "" },
  },
];

for (const c of CASES) {
  test(c.file, async ({ page, browser }) => {
    // 1. The website: the chat right after the visitor shared their details.
    await page.setViewportSize({ width: 1280, height: 960 });
    const chat = await openSite(page, c.site, c.bot);
    await startChat(page, chat);
    await c.talk(page, chat);
    await page.waitForTimeout(1000);
    // Just the chat window, so its text stays readable on the board.
    const frame = (await page.locator('iframe[title="Chat with us"]').boundingBox())!;
    // Match the board's left card (350 × ~600) so nothing is cut at the sides: a strip of the site shows above.
    const bottom = frame.y + frame.height - 80;
    const h = Math.min(bottom, Math.round(frame.width / 0.585));
    const left = await page.screenshot({ clip: { x: frame.x, y: bottom - h, width: frame.width, height: h } });

    // 2. Kyra: the Leads list, with the new lead on top.
    const crm = await page.context().newPage();
    await crm.setViewportSize({ width: 1400, height: 1100 });
    await stubApp(crm);
    await stubTeam(crm);
    const fresh = { ...leadRows[2], id: "l0", ...c.lead, stage: "new", status: "active", source: { name: "chatbot" }, score: 72, tags: ["website-chat"], createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), nextFollowUp: null };
    const rows = [fresh, ...leadRows.filter((r) => r.name !== c.lead.name).slice(0, 8)];
    await crm.route(`${API}/api/account/${ACCOUNT}/leads`, (route) =>
      route.fulfill({ json: envelope({ docs: rows, pagination: { totalDocs: 249, totalPages: 25 }, counts: { status: { active: 197, converted: 38, closed: 14 }, followUp: { overdue: 3, today: 7, week: 18 } }, summary: { total: 249, byStatus: { active: 197, converted: 38, closed: 14 }, byStage: { new: 65, contacted: 46, follow_up: 12, qualified: 47, proposal: 27, won: 38, lost: 14 } } }) }),
    );
    await crm.goto(`/dashboard/account/${ACCOUNT}/leads`);
    const link = crm.getByRole("link", { name: c.lead.name });
    await expect(link).toBeVisible({ timeout: 30_000 });
    await link.evaluate((el, accent) => {
      const row = el.closest("tr") as HTMLElement | null;
      if (row) row.querySelectorAll("td").forEach((td) => ((td as HTMLElement).style.background = `${accent}14`));
    }, c.accent);
    await tidy(crm);
    await blurPersonalDetails(crm);
    await crm.waitForTimeout(500);
    const table = (await crm.getByRole("region", { name: "Leads" }).boundingBox())!;
    const width = 470;
    const right = await crm.screenshot({ clip: { x: table.x + 1, y: table.y + 1, width, height: Math.min(600, 1100 - table.y - 2) } });

    await splitView(browser, c.file, { png: left, label: "On your website" }, { png: right, label: "In Kyra, a moment later" }, c.accent);
  });
}
