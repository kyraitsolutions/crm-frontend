import { expect, test, type Page } from "@playwright/test";

import { ACCOUNT, API, envelope, prepare, stubDemo, daysAgo } from "./demo-data";
import { shot } from "./shot";
import * as imp from "./stubs/contact-import";
import * as settingsDesign from "./stubs/settings-design";
import * as workspaces from "./stubs/settings-workspaces";
import * as integrations from "./stubs/integrations";
import * as waSettings from "./stubs/whatsapp-settings";

const inAccount = (p = "") => `/dashboard/account/${ACCOUNT}${p}`;

const CONTACTS = [
  ["Priya Raman", "whatsapp", "subscribed", ["vip"]],
  ["Rahul Verma", "website", "subscribed", []],
  ["Ananya Iyer", "import", "subscribed", ["diwali"]],
  ["Vikram Rao", "manual", "unsubscribed", []],
  ["Sneha Kulkarni", "chatbot", "subscribed", []],
  ["Arjun Mehta", "import", "bounced", []],
  ["Kavya Nair", "whatsapp", "subscribed", ["vip"]],
  ["Imran Sheikh", "website", "subscribed", []],
].map(([name, source, status, tags], i) => ({
  id: `ct${i}`,
  name,
  phone: `+91 98${String(10000000 + i * 1234567).slice(0, 3)} ${String(40000 + i * 777).slice(0, 5)}`,
  email: `${String(name).split(" ")[0].toLowerCase()}@example.com`,
  source,
  status,
  tags,
  createdAt: daysAgo(i * 3 + 1),
}));

test("contacts", async ({ page }) => {
  await stubDemo(page);
  await page.route(`${API}/api/contacts`, (r) => r.fulfill({ json: envelope({ docs: CONTACTS, pagination: { totalDocs: 1312, totalPages: 94 } }) }));
  await page.goto(inAccount("/contacts"));
  await expect(page.getByText("Kavya Nair").first()).toBeVisible({ timeout: 30_000 });
  await shot(page, "contacts");
  await page.getByRole("checkbox", { name: "Select Priya Raman" }).first().click();
  await page.getByRole("checkbox", { name: "Select Kavya Nair" }).first().click();
  await shot(page, "contacts-selected");
});

async function stubImport(page: Page) {
  let status = "uploaded";
  await page.route(`${API}/api/account/${ACCOUNT}/contacts/imports/config`, (r) => r.fulfill({ json: imp.envelope(imp.config) }));
  await page.route(`${API}/api/account/${ACCOUNT}/contacts/imports`, async (route) => {
    if (route.request().method() === "POST") {
      return route.fulfill({
        status: 201,
        json: imp.envelope({ id: imp.JOB, status: "uploaded", key: "uploads/source.csv", expiresInSec: 900, maxBytes: 1024 * 1024, upload: { url: `${API}/presign-upload`, fields: { key: "uploads/source.csv" }, key: "uploads/source.csv", expiresInSec: 900, maxBytes: 1024 * 1024 } }),
      });
    }
    return route.fulfill({ json: { success: true, result: { docs: [imp.jobDoc(status)] } } });
  });
  await page.route(`${API}/presign-upload`, (r) => r.fulfill({ status: 204, body: "" }));
  await page.route(`${API}/api/account/${ACCOUNT}/contacts/imports/${imp.JOB}/complete-upload`, (r) => {
    status = "validating";
    return r.fulfill({ json: imp.envelope(imp.jobDoc(status)) });
  });
  await page.route(`${API}/api/account/${ACCOUNT}/contacts/imports/${imp.JOB}/preview`, (r) =>
    r.fulfill({
      json: imp.envelope({
        headers: ["Full name", "Mobile", "Email", "City"],
        sampleRows: [
          ["Priya Raman", "9820011223", "priya@example.com", "Mumbai"],
          ["Rahul Verma", "9987654321", "rahul@example.com", "Pune"],
          ["Meera Iyer", "9000022334", "meera@example.com", "Chennai"],
        ],
        totalRows: 1200,
        suggestedMapping: [
          { source: "Full name", target: "name" },
          { source: "Mobile", target: "phone" },
          { source: "Email", target: "email" },
        ],
      }),
    }),
  );
  await page.route(`${API}/api/account/${ACCOUNT}/contacts/imports/${imp.JOB}/dry-run`, (r) =>
    r.fulfill({
      json: imp.envelope({
        sampled: 1200,
        valid: 1184,
        invalid: 16,
        byErrorCode: { INVALID_PHONE: 12, MISSING_PHONE: 4 },
        invalidSamples: [{ rowNumber: 18, raw: ["Test", "12345", "", ""], errors: [{ code: "INVALID_PHONE", message: "Not a valid phone number" }] }],
        validSamples: [{ rowNumber: 1, raw: ["Priya Raman", "9820011223", "priya@example.com", "Mumbai"], normalized: { phone: "+919820011223" } }],
        existingMatches: { count: 42, phones: [], emails: [] },
      }),
    }),
  );
  await page.route(`${API}/api/account/${ACCOUNT}/contacts/imports/${imp.JOB}/events`, (r) =>
    r.fulfill({ status: 200, headers: { "content-type": "text/event-stream" }, body: `event: snapshot\ndata: ${JSON.stringify(imp.jobDoc(status))}\n\n` }),
  );
  await page.route(`${API}/api/account/${ACCOUNT}/contacts/imports/${imp.JOB}`, (r) => {
    if (status === "validating") status = "mapping";
    return r.fulfill({ json: imp.envelope(imp.jobDoc(status)) });
  });
}

test("contact import from a file", async ({ page }) => {
  await stubDemo(page);
  await stubImport(page);
  await page.goto(inAccount("/contacts/imports/new"));
  await expect(page.getByRole("heading", { name: /upload contacts/i })).toBeVisible({ timeout: 30_000 });
  await shot(page, "import-upload");
  await page.locator('input[type="file"]').setInputFiles({
    name: "customers-december.csv",
    mimeType: "text/csv",
    buffer: Buffer.from("Full name,Mobile,Email,City\nPriya Raman,9820011223,priya@example.com,Mumbai\n"),
  });
  await expect(page.getByRole("heading", { name: /map columns/i })).toBeVisible({ timeout: 15_000 });
  // India may already be chosen (detected from the time zone); otherwise pick it.
  await page.getByLabel("Default country (required)").click();
  await page.getByRole("option", { name: /India|^IN / }).first().click({ timeout: 5000 }).catch(() => page.keyboard.press("Escape"));
  await shot(page, "import-map");
  await page.getByRole("button", { name: /continue to review/i }).click();
  await expect(page.getByRole("heading", { name: /review and start/i })).toBeVisible();
  await shot(page, "import-review");
});

/* ------------------------------------------------------------ Settings */

test("settings: account", async ({ page }) => {
  await prepare(page);
  await settingsDesign.stubPages(page);
  await page.goto("/dashboard/settings/profile");
  await page.waitForTimeout(3000);
  await shot(page, "settings-profile");
  await page.goto("/dashboard/settings/appearance");
  await page.waitForTimeout(2500);
  await shot(page, "settings-appearance");
  await page.goto("/dashboard/settings/notifications");
  await expect(page.getByText("Event preferences").first()).toBeVisible({ timeout: 30_000 });
  await shot(page, "settings-notifications");
});

test("settings: team and plan", async ({ page }) => {
  await prepare(page);
  await settingsDesign.stubPages(page);
  await page.goto("/dashboard/settings/users");
  await page.waitForTimeout(3000);
  await shot(page, "settings-users");
  await page.goto("/dashboard/settings/roles");
  await page.waitForTimeout(3000);
  await shot(page, "settings-roles");
  await page.goto("/dashboard/settings/my-plan");
  await expect(page.getByText("Usage this month").first()).toBeVisible({ timeout: 30_000 });
  await shot(page, "settings-my-plan");
  await page.goto("/dashboard/settings/subscription");
  await expect(page.getByText("Current plan").first()).toBeVisible({ timeout: 30_000 });
  await shot(page, "settings-plans");
});

test("settings: workspaces", async ({ page }) => {
  await prepare(page);
  await workspaces.stub(page);
  await page.goto("/dashboard/settings/workspace");
  await expect(page.getByRole("heading", { name: "Workspaces" })).toBeVisible({ timeout: 30_000 });
  await shot(page, "settings-workspaces");
});

test("settings: company, configuration, data", async ({ page }) => {
  await stubDemo(page);
  for (const [path, name] of [
    ["/dashboard/settings/company-details", "settings-company"],
    ["/dashboard/settings/configuration/lead-statuses", "settings-lead-statuses"],
    ["/dashboard/settings/configuration/automations", "settings-automations"],
    ["/dashboard/settings/webhook", "settings-webhooks"],
    ["/dashboard/settings/recyclebin", "settings-recycle-bin"],
    ["/dashboard/settings/activity-logs", "settings-activity"],
  ]) {
    await page.goto(path);
    await page.waitForTimeout(3000);
    await shot(page, name);
  }
});

test("settings: integrations and whatsapp", async ({ page }) => {
  await prepare(page);
  await integrations.stub(page);
  await page.goto("/dashboard/settings/integrations");
  await expect(page.getByRole("link", { name: "WhatsApp Business" })).toBeVisible({ timeout: 30_000 });
  await shot(page, "settings-integrations");
});

test("channels: whatsapp", async ({ page }) => {
  await prepare(page);
  await waSettings.stub(page);
  await page.goto(`${waSettings.BASE}/overview`);
  await expect(page.getByRole("heading", { name: "Account health" })).toBeVisible({ timeout: 30_000 });
  await shot(page, "wa-settings-overview");
  await page.goto(`${waSettings.BASE}/canned-messages`);
  await page.waitForTimeout(2500);
  await shot(page, "wa-canned");
  await page.goto(`${waSettings.BASE}/optin`);
  await expect(page.getByRole("heading", { name: "Opt-out keywords" })).toBeVisible({ timeout: 30_000 });
  await shot(page, "wa-optin");
});

test("settings: storage and uploading a file", async ({ page }) => {
  await stubDemo(page);
  const MB = 1024 * 1024;
  await page.route(`${API}/api/account/${ACCOUNT}/storage**`, async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname.endsWith("/upload-url"))
      return route.fulfill({ json: envelope({ doc: { uploadUrl: "https://uploads.example/put", key: "media/x/price-list.pdf", contentType: "application/pdf", kind: "document", maxSize: 100 * MB } }) });
    if (url.pathname.endsWith("/media"))
      return route.fulfill({
        json: envelope({
          docs: [
            { id: "m1", kind: "document", source: "upload", name: "Price list December.pdf", mimeType: "application/pdf", size: 820_000, createdAt: daysAgo(2) },
            { id: "m2", kind: "document", source: "whatsapp", name: "Signed quote.pdf", mimeType: "application/pdf", size: 240_000, createdAt: daysAgo(4), direction: "received" },
            { id: "m3", kind: "document", source: "upload", name: "Product brochure.pdf", mimeType: "application/pdf", size: 2_400_000, createdAt: daysAgo(9) },
          ],
          nextBefore: null,
        }),
      });
    return route.fulfill({
      json: envelope({
        doc: {
          modules: [
            { key: "leads", label: "Leads", group: "CRM", count: 1248, approxBytes: 2.6 * MB },
            { key: "contacts", label: "Contacts", group: "CRM", count: 1312, approxBytes: 1.9 * MB },
            { key: "conversations", label: "Conversations", group: "Inbox", count: 860, approxBytes: 0.9 * MB },
            { key: "messages", label: "Messages", group: "Inbox", count: 14_200, approxBytes: 9.8 * MB },
            { key: "chatbots", label: "Chatbots", group: "Automation", count: 3, approxBytes: 40_000 },
            { key: "campaigns", label: "Email campaigns", group: "Marketing", count: 12, approxBytes: 420_000 },
          ],
          totals: { records: 17_635, approxBytes: 15.7 * MB },
          media: {
            kinds: [
              { key: "image", label: "Photos", count: 412, bytes: 96 * MB, withSize: 400 },
              { key: "video", label: "Videos", count: 18, bytes: 140 * MB, withSize: 18 },
              { key: "audio", label: "Voice notes & audio", count: 95, bytes: 21 * MB, withSize: 95 },
              { key: "document", label: "Documents", count: 64, bytes: 38 * MB, withSize: 60 },
              { key: "emailAttachment", label: "Email attachments", count: 27, bytes: 11 * MB, withSize: 27 },
            ],
            totals: { files: 616, bytes: 306 * MB },
          },
          recycleBin: 4,
          updatedAt: new Date().toISOString(),
        },
      }),
    });
  });
  // The upload itself never finishes, so the progress bar stays on screen.
  await page.route("https://uploads.example/**", () => new Promise(() => {}));

  await page.goto("/dashboard/settings/storage");
  await expect(page.getByRole("list", { name: "Media files by type" })).toBeVisible({ timeout: 30_000 });
  await shot(page, "settings-storage");
  await page.getByRole("button", { name: /Documents/ }).first().click();
  await expect(page.getByText("Price list December.pdf")).toBeVisible();
  const [chooser] = await Promise.all([page.waitForEvent("filechooser"), page.getByRole("button", { name: /Upload files/ }).click()]);
  await chooser.setFiles({ name: "Catalogue 2027.pdf", mimeType: "application/pdf", buffer: Buffer.concat([Buffer.from("%PDF-1.7\n"), Buffer.alloc(900_000)]) });
  await page.waitForTimeout(800);
  const media = page.locator("section[aria-labelledby='storage-media']");
  await media.scrollIntoViewIfNeeded();
  await shot(page, "settings-storage-upload");
});
