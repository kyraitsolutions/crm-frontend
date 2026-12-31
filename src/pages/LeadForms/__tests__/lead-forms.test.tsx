import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("notistack", async (importOriginal) => ({
  ...(await importOriginal<typeof import("notistack")>()),
  enqueueSnackbar: () => undefined,
}));

import { AlertDialog } from "@/components/common/AlertDialogPopup";
import { PERMISSIONS } from "@/rbac";
import { useAccountAccessStore } from "@/stores/account-access.store";
import { useTeamsStore } from "@/stores/team.store";
import { server } from "@/test/msw/server";

import LeadFormBuilderPage from "../LeadFormBuilderPage";
import LeadFormsPage from "../LeadFormsPage";
import PublicLeadFormPage from "../PublicLeadFormPage";
import { EMPTY_FORM, embedCode, previewFields } from "../lead-form.api";

const ok = (result: unknown, status = 200) => HttpResponse.json({ success: true, responseStatusCode: status, responseMessage: "ok", result }, { status });

const FORM = {
  id: "f1",
  formTitle: "Website enquiry",
  formDescription: "Homepage form",
  headerImage: "",
  formName: "website-enquiry",
  status: true,
  formFields: { name: true, email: true, phoneNumber: true, company: false, message: false, customFields: [{ label: "Team size", key: "team_size", type: "dropdown", required: true, options: ["1-10", "11-50"] }] },
  successMessage: "Thanks!",
  successCTA: null,
  successCTADestination: "",
  buttonText: "Send",
  ownerId: null,
  fields: [],
  submissions: 12,
  lastSubmissionAt: new Date(Date.now() - 2 * 3_600_000).toISOString(),
  createdAt: "2026-12-01T10:00:00.000Z",
  updatedAt: "2026-12-07T10:00:00.000Z",
};

function Where() {
  const location = useLocation();
  return <output data-testid="where">{location.pathname + location.search}</output>;
}

const renderAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/dashboard/account/:accountId/lead-forms" element={<><LeadFormsPage /><AlertDialog /></>} />
        <Route path="/dashboard/account/:accountId/lead-forms/create" element={<LeadFormBuilderPage />} />
        <Route path="/dashboard/account/:accountId/lead-forms/:formId/update" element={<LeadFormBuilderPage />} />
        <Route path="/f/:formId" element={<PublicLeadFormPage />} />
      </Routes>
      <Where />
    </MemoryRouter>,
  );

const ALL = [PERMISSIONS.LEADS_FORMS.VIEW, PERMISSIONS.LEADS_FORMS.CREATE, PERMISSIONS.LEADS_FORMS.UPDATE, PERMISSIONS.LEADS_FORMS.DELETE];

describe("preview fields", () => {
  it("lists built-ins, custom fields in order, then the message; consent is always required", () => {
    const fields = previewFields({ formFields: { ...EMPTY_FORM.formFields, message: true } });
    expect(fields.map((f) => f.key)).toEqual(["name", "email", "phone", "company", "custom_0", "message"]);
    expect(fields[4]).toMatchObject({ type: "consent", required: true });
    expect(embedCode("f1", "https://app.kyra")).toContain('src="https://app.kyra/f/f1?embed=1"');
  });
});

describe("Lead forms list", () => {
  let updates: unknown[];
  beforeEach(() => {
    updates = [];
    useAccountAccessStore.setState({ permissions: ALL } as never);
    server.use(
      http.get("*/account/:accountId/forms", () => ok({ docs: [FORM, { ...FORM, id: "f2", formTitle: "Webinar sign-up", status: false, submissions: 0, lastSubmissionAt: null }] })),
      http.put("*/account/:accountId/form/:formId", async ({ request }) => {
        updates.push(await request.json());
        return ok({ doc: FORM });
      }),
      http.delete("*/account/:accountId/form/:formId", () => ok({ doc: { id: "f1" } })),
    );
  });

  it("shows responses, filters Live / Off and searches", async () => {
    const user = userEvent.setup();
    renderAt("/dashboard/account/acc1/lead-forms");
    expect(await screen.findByRole("link", { name: "Website enquiry" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /12/ })).toHaveAttribute("href", "/dashboard/account/acc1/leads?form=f1");
    expect(screen.getByText("2h ago")).toBeInTheDocument();
    await user.click(screen.getByRole("radio", { name: /Off/ }));
    expect(screen.queryByRole("link", { name: "Website enquiry" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Webinar sign-up" })).toBeInTheDocument();
    await user.click(screen.getByRole("radio", { name: /All/ }));
    await user.type(screen.getByRole("searchbox", { name: "Search forms" }), "webinar");
    expect(screen.queryByRole("link", { name: "Website enquiry" })).not.toBeInTheDocument();
  });

  it("turns a form off with just its status", async () => {
    const user = userEvent.setup();
    renderAt("/dashboard/account/acc1/lead-forms");
    await user.click(await screen.findByRole("switch", { name: "Website enquiry takes responses" }));
    await waitFor(() => expect(updates).toEqual([{ status: false }]));
  });

  it("asks before deleting", async () => {
    const user = userEvent.setup();
    renderAt("/dashboard/account/acc1/lead-forms");
    await user.click(await screen.findByRole("button", { name: "More for Website enquiry" }));
    await user.click(await screen.findByRole("menuitem", { name: /Delete/ }));
    const dialog = await screen.findByRole("alertdialog");
    expect(dialog).toHaveTextContent("“Website enquiry” will stop taking responses");
    await user.click(within(dialog).getByRole("button", { name: "Delete form" }));
    await waitFor(() => expect(screen.queryByRole("link", { name: "Website enquiry" })).not.toBeInTheDocument());
  });
});

describe("Lead form builder", () => {
  let created: Record<string, any> | null;
  beforeEach(() => {
    created = null;
    useAccountAccessStore.setState({ permissions: ALL } as never);
    useTeamsStore.setState({ getTeams: async () => [{ userId: "u1", email: "neha@example.com", userProfile: { firstName: "Neha", lastName: "Gupta" } }] } as never);
    server.use(
      http.post("*/account/:accountId/form", async ({ request }) => {
        created = (await request.json()) as Record<string, any>;
        return ok({ doc: { ...FORM, ...created, id: "new1" } }, 201);
      }),
      http.get("*/account/:accountId/form/:formId", () => ok({ doc: FORM })),
    );
  });

  it("adds a dropdown, edits it, and creates the form", async () => {
    const user = userEvent.setup();
    renderAt("/dashboard/account/acc1/lead-forms/create");
    await user.click(await screen.findByRole("button", { name: /Dropdown/ }));
    const editor = screen.getByRole("group", { name: "Edit Choose one" });
    const label = within(editor).getByLabelText("Label");
    await user.clear(label);
    await user.type(label, "Budget");
    await user.type(within(screen.getByRole("group", { name: "Edit Budget" })).getByRole("textbox", { name: "New choice" }), "Over 1L{Enter}");
    await user.click(screen.getByRole("button", { name: "Create form" }));
    await waitFor(() => expect(created).not.toBeNull());
    const fields = created!.formFields.customFields;
    expect(fields.at(-1)).toMatchObject({ label: "Budget", type: "dropdown", options: ["Option 1", "Option 2", "Over 1L"] });
    await waitFor(() => expect(screen.getByTestId("where")).toHaveTextContent("/lead-forms/new1/update"));
    expect(screen.getByRole("button", { name: "Copy embed code" })).toBeInTheDocument();
  });

  it("won't remove both email and phone", async () => {
    const user = userEvent.setup();
    renderAt("/dashboard/account/acc1/lead-forms/create");
    const palette = await screen.findByRole("region", { name: "Field palette" });
    await user.click(within(palette).getByRole("button", { name: /Email/ }));
    await user.click(within(palette).getByRole("button", { name: /Phone/ }));
    expect(within(palette).getByRole("button", { name: /Phone/ })).toHaveAttribute("aria-pressed", "true");
  });
});

describe("Public lead form", () => {
  let submitted: Record<string, any> | null;
  beforeEach(() => {
    submitted = null;
    server.use(
      http.get("*/api/public/forms/:formId", ({ params }) =>
        params.formId === "closed"
          ? HttpResponse.json({ success: false, responseStatusCode: 404, responseMessage: "This form isn't taking responses right now." }, { status: 404 })
          : ok({
              doc: {
                id: "f1",
                formTitle: "Request a demo",
                formDescription: "Tell us how to reach you.",
                headerImage: "",
                buttonText: "Request a demo",
                fields: [
                  { key: "name", label: "Full name", type: "text", required: true, placeholder: "Your name", options: [] },
                  { key: "email", label: "Work email", type: "email", required: false, placeholder: "", options: [] },
                  { key: "consent", label: "I agree to be contacted", type: "consent", required: true, placeholder: "", options: [] },
                ],
              },
            }),
      ),
      http.post("*/api/public/forms/:formId/submit", async ({ request }) => {
        submitted = (await request.json()) as Record<string, any>;
        if (!submitted.values.consent) {
          return HttpResponse.json(
            { success: false, responseStatusCode: 400, responseMessage: "Please tick this box to continue.", errors: [{ fields: { consent: "Please tick this box to continue." } }] },
            { status: 400 },
          );
        }
        return ok({ doc: { successMessage: "Thanks, Priya!", successCTA: "whatsapp", successCTADestination: "+91 98765 43210" } }, 201);
      }),
    );
  });

  it("shows field errors from the server, then the thank-you message and CTA", async () => {
    const user = userEvent.setup();
    renderAt("/f/f1");
    expect(await screen.findByRole("heading", { name: "Request a demo" })).toBeInTheDocument();
    await user.type(screen.getByLabelText(/Full name/), "Priya");
    await user.type(screen.getByLabelText(/Work email/), "priya@example.com");
    await user.click(screen.getByRole("button", { name: "Request a demo" }));
    expect(await screen.findByText("Please tick this box to continue.")).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("Please check the highlighted fields.");
    await user.click(screen.getByRole("checkbox", { name: /I agree/ }));
    await user.click(screen.getByRole("button", { name: "Request a demo" }));
    expect(await screen.findByText("Thanks, Priya!")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Chat on WhatsApp/ })).toHaveAttribute("href", "https://wa.me/919876543210");
    expect(submitted).toMatchObject({ values: { name: "Priya", email: "priya@example.com", consent: true }, website: "" });
    // Opened as a link: the form's own address (campaign tags included) is the page.
    expect(submitted?.tracking).toMatchObject({ pageUrl: window.location.href, language: expect.any(String) });
  });

  it("opens the thank-you page after a submission when the form has one", async () => {
    server.use(
      http.post("*/api/public/forms/:formId/submit", async ({ request }) => {
        submitted = (await request.json()) as Record<string, any>;
        return ok({ doc: { successMessage: "Thanks!", successCTA: null, successCTADestination: "", redirectUrl: "https://example.com/thank-you" } }, 201);
      }),
    );
    const assign = vi.fn();
    const original = window.location;
    Object.defineProperty(window, "location", { configurable: true, value: { ...original, assign, href: original.href } });
    try {
      const user = userEvent.setup();
      renderAt("/f/f1");
      await user.type(await screen.findByLabelText(/Full name/), "Priya");
      await user.click(screen.getByRole("checkbox", { name: /I agree/ }));
      await user.click(screen.getByRole("button", { name: "Request a demo" }));
      await waitFor(() => expect(assign).toHaveBeenCalledWith("https://example.com/thank-you"));
      expect(screen.getByRole("link", { name: /Continue/ })).toHaveAttribute("href", "https://example.com/thank-you");
    } finally {
      Object.defineProperty(window, "location", { configurable: true, value: original });
    }
  });

  it("says when a form is closed", async () => {
    renderAt("/f/closed");
    expect(await screen.findByText("This form isn't taking responses right now.")).toBeInTheDocument();
  });
});
