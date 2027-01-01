import { test } from "@playwright/test";
import { ACCOUNT } from "../e2e/support/app-stubs";
import { stubCareers, stubFacebook, stubMetaAds } from "./new-features-demo";

// Full-screen probes of the new feature screens, to plan the website crops. PROBE=<dir> required.
const PROBE = process.env.PROBE || "test-results";
const ACC = `/dashboard/account/${ACCOUNT}`;
const FB = "/dashboard/settings/facebook";

test.beforeEach(async ({ page }) => page.setViewportSize({ width: 1440, height: 1000 }));

const shots: [string, (p: import("@playwright/test").Page) => Promise<void>, string][] = [
  ["ads-overview", stubMetaAds, `${FB}/ads`],
  ["ads-campaigns", stubMetaAds, `${FB}/ads/campaigns`],
  ["ads-create", stubMetaAds, `${FB}/ads/create`],
  ["ads-account", stubMetaAds, `${FB}/ads/account`],
  ["ads-alerts", stubMetaAds, `${FB}/ads/alerts`],
  ["fb-posts", stubFacebook, `${FB}/posts`],
  ["fb-insights", stubFacebook, `${FB}/insights`],
  ["fb-setting", stubFacebook, `${FB}/setting`],
  ["careers-jobs", stubCareers, `${ACC}/careers`],
  ["careers-job", stubCareers, `${ACC}/careers/jobs/interior-designer`],
  ["careers-apps", stubCareers, `${ACC}/careers/applications`],
  ["careers-app", stubCareers, `${ACC}/careers/applications/a3`],
  ["careers-settings", stubCareers, `${ACC}/careers/settings`],
];

for (const [name, stub, path] of shots) {
  test(`probe ${name}`, async ({ page }) => {
    await stub(page);
    await page.goto(path);
    await page.waitForTimeout(2500);
    await page.screenshot({ path: `${PROBE}/${name}.png` });
  });
}
