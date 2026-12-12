import { expect, test, type Page } from "@playwright/test";
import { ACCOUNT, API, clippedContent, envelope, stubApp } from "./support/app-stubs";

// Lead forms: list, builder and the public form, at desktop / tablet / phone, light + dark.

const FORM = {
  id: "f1",
  formTitle: "Request a demo",
  formDescription: "Tell us how to reach you.",
  headerImage: "",
  formName: "request-a-demo",
  status: true,
  formFields: {
    name: true,
    email: true,
    phoneNumber: true,
    company: true,
    message: false,
    customFields: [
      { label: "Team size", key: "team_size", type: "dropdown", required: true, options: ["1-10", "11-50", "51-200"] },
      { label: "I agree to be contacted about my request.", key: "consent", type: "consent", required: true, options: [] },
    ],
  },
  successMessage: "Thanks! We'll be in touch soon.",
  successCTA: "whatsapp",
  successCTADestination: "+919876543210",
  buttonText: "Request a demo",
  ownerId: null,
  fields: [] as unknown[],
  submissions: 128,
  lastSubmissionAt: new Date(Date.now() - 3 * 3_600_000).toISOString(),
  createdAt: "2026-12-01T10:00:00.000Z",
  updatedAt: "2026-12-08T10:00:00.000Z",
};
const PUBLIC_FIELDS = [
  { key: "name", label: "Full name", type: "text", required: true, placeholder: "Your name", options: [] },
  { key: "email", label: "Work email", type: "email", required: false, placeholder: "name@example.com", options: [] },
  { key: "phone", label: "Phone", type: "phone", required: false, placeholder: "", options: [] },
  { key: "company", label: "Company", type: "text", required: false, placeholder: "Company name", options: [] },
  { key: "team_size", label: "Team size", type: "dropdown", required: true, placeholder: "", options: ["1-10", "11-50"] },
  { key: "consent", label: "I agree to be contacted about my request.", type: "consent", required: true, placeholder: "", options: [] },
];

async function stubForms(page: Page) {
  await stubApp(page);
  await page.route(`${API}/api/account/${ACCOUNT}/forms`, (route) =>
    route.fulfill({ json: envelope({ docs: [FORM, { ...FORM, id: "f2", formTitle: "Webinar sign-up", formDescription: "December product webinar", status: false, submissions: 0, lastSubmissionAt: null }, { ...FORM, id: "f3", formTitle: "Pricing page enquiry", submissions: 41 }] }) }),
  );
  await page.route(`${API}/api/account/${ACCOUNT}/form/f1`, (route) => route.fulfill({ json: envelope({ doc: FORM }) }));
  await page.route(`${API}/api/public/forms/f1`, (route) => route.fulfill({ json: envelope({ doc: { id: "f1", formTitle: FORM.formTitle, formDescription: FORM.formDescription, headerImage: "", buttonText: FORM.buttonText, fields: PUBLIC_FIELDS } }) }));
}

const SIZES = [
  { name: "desktop", width: 1440, height: 900 },
  { name: "tablet", width: 834, height: 1112 },
  { name: "phone", width: 390, height: 844 },
];

async function shoot(page: Page, name: string) {
  await page.screenshot({ path: `test-results/lead-forms-${name}.png` });
  await page.evaluate(() => document.documentElement.classList.add("dark"));
  await page.waitForTimeout(600);
  await page.screenshot({ path: `test-results/lead-forms-${name}-dark.png` });
  await page.evaluate(() => document.documentElement.classList.remove("dark"));
}

for (const size of SIZES) {
  test(`list and builder (${size.name})`, async ({ page }) => {
    await page.setViewportSize(size);
    await stubForms(page);
    await page.goto(`/dashboard/account/${ACCOUNT}/lead-forms`);
    await expect(page.getByRole("link", { name: "Request a demo" })).toBeVisible({ timeout: 30_000 });
    expect.soft(await clippedContent(page)).toEqual([]);
    await shoot(page, `list-${size.name}`);

    await page.goto(`/dashboard/account/${ACCOUNT}/lead-forms/f1/update`);
    await expect(page.getByRole("region", { name: "Form preview" })).toBeVisible({ timeout: 30_000 });
    await page.getByRole("button", { name: "Edit Team size" }).click();
    await expect(page.getByRole("group", { name: "Edit Team size" })).toBeVisible();
    expect.soft(await clippedContent(page)).toEqual([]);
    await shoot(page, `builder-${size.name}`);
  });

  test(`public form (${size.name})`, async ({ page }) => {
    await page.setViewportSize(size);
    await stubForms(page);
    await page.route(`${API}/api/public/forms/f1/submit`, (route) =>
      route.fulfill({ status: 201, json: envelope({ doc: { successMessage: "Thanks! We'll be in touch soon.", successCTA: "whatsapp", successCTADestination: "+919876543210" } }) }),
    );
    await page.goto(`/f/f1`);
    await expect(page.getByRole("heading", { name: "Request a demo" })).toBeVisible({ timeout: 30_000 });
    await shoot(page, `public-${size.name}`);
    await page.getByLabel(/Full name/).fill("Priya Sharma");
    await page.getByLabel(/Work email/).fill("priya@example.com");
    await page.getByRole("button", { name: "Request a demo" }).click();
    await expect(page.getByText("Thanks! We'll be in touch soon.")).toBeVisible();
    await expect(page.getByRole("link", { name: /Chat on WhatsApp/ })).toHaveAttribute("href", "https://wa.me/919876543210");
  });
}

test("embedded form has no page chrome", async ({ page }) => {
  await page.setViewportSize({ width: 600, height: 900 });
  await stubForms(page);
  await page.goto(`/f/f1?embed=1`);
  await expect(page.getByRole("heading", { name: "Request a demo" })).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText("Powered by Kyra CRM")).toHaveCount(0);
  await page.screenshot({ path: "test-results/lead-forms-public-embed.png" });
});
