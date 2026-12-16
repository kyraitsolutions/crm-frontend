// Generated from e2e/lead-forms.spec.ts (data and stubs only). Re-run gen-stubs to refresh.
/* eslint-disable */
// @ts-nocheck
import { expect, test, type Page } from "@playwright/test";
import { ACCOUNT, API, clippedContent, envelope, stubApp } from "../../../../e2e/support/app-stubs";

// Lead forms: list, builder and the public form, at desktop / tablet / phone, light + dark.

export const FORM = {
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
export const PUBLIC_FIELDS = [
  { key: "name", label: "Full name", type: "text", required: true, placeholder: "Your name", options: [] },
  { key: "email", label: "Work email", type: "email", required: false, placeholder: "name@example.com", options: [] },
  { key: "phone", label: "Phone", type: "phone", required: false, placeholder: "", options: [] },
  { key: "company", label: "Company", type: "text", required: false, placeholder: "Company name", options: [] },
  { key: "team_size", label: "Team size", type: "dropdown", required: true, placeholder: "", options: ["1-10", "11-50"] },
  { key: "consent", label: "I agree to be contacted about my request.", type: "consent", required: true, placeholder: "", options: [] },
];

export async function stubForms(page: Page) {
  await stubApp(page);
  await page.route(`${API}/api/account/${ACCOUNT}/forms`, (route) =>
    route.fulfill({ json: envelope({ docs: [FORM, { ...FORM, id: "f2", formTitle: "Webinar sign-up", formDescription: "December product webinar", status: false, submissions: 0, lastSubmissionAt: null }, { ...FORM, id: "f3", formTitle: "Pricing page enquiry", submissions: 41 }] }) }),
  );
  await page.route(`${API}/api/account/${ACCOUNT}/form/f1`, (route) => route.fulfill({ json: envelope({ doc: FORM }) }));
  await page.route(`${API}/api/public/forms/f1`, (route) => route.fulfill({ json: envelope({ doc: { id: "f1", formTitle: FORM.formTitle, formDescription: FORM.formDescription, headerImage: "", buttonText: FORM.buttonText, fields: PUBLIC_FIELDS } }) }));
}

export const SIZES = [
  { name: "desktop", width: 1440, height: 900 },
  { name: "tablet", width: 834, height: 1112 },
  { name: "phone", width: 390, height: 844 },
];

export async function shoot(page: Page, name: string) {
  await page.screenshot({ path: `test-results/lead-forms-${name}.png` });
  await page.evaluate(() => document.documentElement.classList.add("dark"));
  await page.waitForTimeout(600);
  await page.screenshot({ path: `test-results/lead-forms-${name}-dark.png` });
  await page.evaluate(() => document.documentElement.classList.remove("dark"));
}
