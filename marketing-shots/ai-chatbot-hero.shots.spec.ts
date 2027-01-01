import { expect, test } from "@playwright/test";
import { aspectOf, capture, focusClip, PRODUCT } from "./shots-helpers";
import { leadToast, openSite, reply, SHOP, startChat, WIDGET_BROWSER } from "./widget-site";

// /product/ai-chatbot hero: the plant shop's site with the chat answering a delivery question.

test.use(WIDGET_BROWSER);


test("hero", async ({ page }) => {
  await page.setViewportSize({ width: 1120, height: 640 });
  const chat = await openSite(page, "plants", SHOP);
  await startChat(page, chat);
  await reply(page, chat, "What can I help you with today?", "Do you deliver to Pune?");
  // Stop with the email typed but not sent: the question, the answer and the ask all stay in view.
  await expect(chat.getByText("Share your email")).toBeVisible({ timeout: 15_000 });
  await chat.getByRole("textbox").last().fill("rohan.k@example.com");
  await leadToast(page, "Rohan K.", "Website chat · Pune", "#15803D");
  // Tuck the notice against the chat's left edge so the close-up keeps it.
  await page.evaluate(() => {
    const frame = document.querySelector('iframe[title="Chat with us"]')!.getBoundingClientRect();
    const toast = document.body.lastElementChild as HTMLElement;
    Object.assign(toast.style, { left: "auto", right: `${window.innerWidth - frame.left - 70}px`, bottom: "56px", zIndex: "2147483647" });
  });
  await page.waitForTimeout(1200);
  await capture(page, "products/ai-chatbot/hero.webp", PRODUCT, async () => focusClip(page, [page.locator('iframe[title="Chat with us"]')], aspectOf(PRODUCT), { pad: 20, grow: "start" }));
});
