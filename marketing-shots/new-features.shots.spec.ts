import { expect, test, type Locator, type Page } from "@playwright/test";
import { ACCOUNT } from "../e2e/support/app-stubs";
import { stubCareers, stubFacebook, stubMetaAds } from "./new-features-demo";
import { aspectOf, capture, focusClip, pageArea, PRODUCT, spotlight } from "./shots-helpers";

// Website product pages for features added in the CRM: /product/meta-ads, /product/facebook-pages,
// /product/careers-hiring. Hero + steps, 1280 × 960, in images/products/<page>/.

const A = aspectOf(PRODUCT);
const ACC = `/dashboard/account/${ACCOUNT}`;
const FB = "/dashboard/settings/facebook";

async function open(page: Page, stub: (p: Page) => Promise<void>, path: string, ready: Locator | string, width = 1440) {
  await page.setViewportSize({ width, height: 1000 });
  await stub(page);
  await page.goto(path);
  await expect(typeof ready === "string" ? page.getByText(ready).first() : ready).toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(800);
}
// Crops 780–1000 CSS px wide: whole cards, text a little under real size on the website.
const shot = async (page: Page, file: string, targets: Locator[], pad = 24, grow: "start" | "end" | "center" = "end", maxWidth = 900, minWidth = 780) =>
  capture(page, file, PRODUCT, async () => focusClip(page, targets, A, { pad, grow, maxWidth, minWidth, within: await pageArea(page) }));

// ── Meta Ads ──
test.describe("meta-ads", () => {
  const DIR = "products/meta-ads";
  test("hero overview", async ({ page }) => {
    await open(page, stubMetaAds, `${FB}/ads`, "Spend per day");
    await shot(page, `${DIR}/hero.webp`, [page.getByText("Spend · 30 days"), page.getByText("Last 30 days, with leads per day")], 20);
  });
  test("step-1 create ad", async ({ page }) => {
    await open(page, stubMetaAds, `${FB}/ads/create`, "What should the ad do?");
    await shot(page, `${DIR}/step-1.webp`, [page.getByText("What should the ad do?"), page.getByText("Boost a post")], 28);
  });
  test("step-2 campaigns", async ({ page }) => {
    await open(page, stubMetaAds, `${FB}/ads/campaigns`, "Diwali offer");
    await shot(page, `${DIR}/step-2.webp`, [page.getByText("Baner 3BHK · site visits").first(), page.getByText("Diwali offer").first()], 24, "end", 1000, 960);
  });
  test("step-3 budget alerts", async ({ page }) => {
    await open(page, stubMetaAds, `${FB}/ads/alerts`, "Low-budget alerts");
    await shot(page, `${DIR}/step-3.webp`, [page.getByText("Low-budget alerts"), page.getByText("Ad account problems")], 24);
  });
  test("step-4 ad account", async ({ page }) => {
    await open(page, stubMetaAds, `${FB}/ads/account`, "Smallest daily budget");
    await shot(page, `${DIR}/step-4.webp`, [page.getByText("Spending limit").first(), page.getByText("Smallest daily budget")], 20);
  });
});

// ── Facebook Page tools ──
test.describe("facebook-pages", () => {
  const DIR = "products/facebook-pages";
  test("hero insights", async ({ page }) => {
    await open(page, stubFacebook, `${FB}/insights`, "Content views per day");
    await shot(page, `${DIR}/hero.webp`, [page.getByText("Followers now"), page.getByText("Content views per day")], 20);
  });
  test("step-1 posts", async ({ page }) => {
    await open(page, stubFacebook, `${FB}/posts`, "Three ways to make a small balcony");
    await shot(page, `${DIR}/step-1.webp`, [page.getByText(/Our new Koregaon Park/), page.getByText(/Three ways to make/)], 24, "end", 960);
  });
  test("step-2 comments", async ({ page }) => {
    await open(page, stubFacebook, `${FB}/posts`, "Three ways to make a small balcony");
    await page.getByRole("button", { name: /^24 comments/ }).click();
    const panel = page.getByRole("dialog").last();
    await expect(panel.getByText("Do you also design small offices?")).toBeVisible();
    await page.waitForTimeout(600);
    await spotlight(page);
    const box = (await panel.boundingBox())!;
    await capture(page, `${DIR}/step-2.webp`, PRODUCT, async () =>
      focusClip(page, [panel.getByText("Do you also design small offices?"), panel.getByText("Cheap followers here >>> bit.ly/xyz")], A, { pad: 24, grow: "center", maxWidth: box.width, minWidth: box.width, within: box }));
  });
  test("step-3 permissions", async ({ page }) => {
    await open(page, stubFacebook, `${FB}/setting`, "Permissions");
    const card = page.getByText("What Facebook allowed Kyra to do");
    await card.scrollIntoViewIfNeeded();
    await page.waitForTimeout(300);
    await shot(page, `${DIR}/step-3.webp`, [page.getByText("Permissions", { exact: true }), page.getByText("Page insights (views, engagement, followers)")], 24, "end", 960);
  });
});

// ── Careers & hiring ──
test.describe("careers-hiring", () => {
  const DIR = "products/careers-hiring";
  test("hero jobs", async ({ page }) => {
    await open(page, stubCareers, `${ACC}/careers`, "Site Supervisor", 1280);
    await shot(page, `${DIR}/hero.webp`, [page.getByText("On the website").first(), page.getByText("3D Visualiser").first()], 20, "end", 1000, 960);
  });
  test("step-1 job editor", async ({ page }) => {
    await open(page, stubCareers, `${ACC}/careers/jobs/interior-designer`, "Job details", 1280);
    await shot(page, `${DIR}/step-1.webp`, [page.getByText("Job details"), page.getByText("View on website")], 20, "end", 1000);
  });
  test("step-2 applications", async ({ page }) => {
    await open(page, stubCareers, `${ACC}/careers/applications`, "Vikram Nair", 1280);
    await shot(page, `${DIR}/step-2.webp`, [page.getByText("Ishita Deshpande").first(), page.getByText("Vikram Nair").first()], 24, "end", 1000, 960);
  });
  test("step-3 application", async ({ page }) => {
    await open(page, stubCareers, `${ACC}/careers/applications/a3`, "Team notes", 1280);
    await shot(page, `${DIR}/step-3.webp`, [page.getByText("Applicant", { exact: true }), page.getByText("Resume", { exact: true })], 20, "end", 1000);
  });
  test("step-4 linkedin and website", async ({ page }) => {
    await open(page, stubCareers, `${ACC}/careers/settings`, "Careers page on your website", 1280);
    await shot(page, `${DIR}/step-4.webp`, [page.getByText("Post as"), page.getByText("Careers page on your website")], 20, "center", 1000);
  });
});
