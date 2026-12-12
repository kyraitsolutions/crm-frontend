import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AuthStoreManager } from "@/stores";
import { server } from "@/test/msw/server";

// Detection reads the machine's time zone; pin it so results don't depend on where tests run.
vi.mock("@/utils/detect-country", () => ({ detectCountry: async () => "IN" }));
import type { IUser } from "@/types";
import { OnboardingPage } from "../onboarding.page";

// Figma N1: personal → company → goals (creates the workspace) → channels → team → ready.

const ONBOARDING_URL = "*/organization/onboarding";
const DRAFT_URL = "*/organization/onboarding/draft";
const ok = (result: unknown, status = 200) =>
  HttpResponse.json({ success: true, responseStatusCode: status, responseMessage: "ok", result }, { status });
const fail = (status: number, code?: string, message = "Error") =>
  HttpResponse.json({ success: false, responseStatusCode: status, responseMessage: message, code }, { status });

const owner = { id: "u1", email: "priya@aarohi.in", onboarding: false, userProfile: { firstName: "Priya", lastName: "" } } as unknown as IUser;

const workspaceHandlers = () => [
  http.get("*/account", () => ok({ docs: [{ id: "acc1", name: "Aarohi Retail" }] })),
  http.get("*/roles", () =>
    ok({
      docs: [
        { id: "r-owner", name: "OWNER" },
        { id: "r-admin", name: "ADMIN" },
        { id: "r-am", name: "ACCOUNT_MANAGER" },
      ],
    }),
  ),
  http.get("*/me", () => ok({ doc: { ...owner, onboarding: true } })),
];

const renderPage = () =>
  render(
    <MemoryRouter initialEntries={["/on-boarding"]}>
      <Routes>
        <Route path="/on-boarding" element={<OnboardingPage />} />
        <Route path="/dashboard" element={<p>Dashboard</p>} />
        <Route path="/dashboard/settings/whatsapp" element={<p>WhatsApp setup</p>} />
        <Route path="/login" element={<p>Sign in page</p>} />
      </Routes>
    </MemoryRouter>,
  );

/** Opens a Kyra dropdown by its label and clicks an option. */
const pick = async (user: ReturnType<typeof userEvent.setup>, label: string, option: string) => {
  await user.click(screen.getByLabelText(label));
  await user.click(await screen.findByRole("option", { name: option }));
};

const continueButton = () => screen.getByRole("button", { name: "Continue" });

/** Personal + company steps with valid values; ends on the goals step. */
const fillToGoals = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.type(await screen.findByLabelText("Phone"), "98765 43210");
  await pick(user, "Role", "Founder / Owner");
  await user.click(continueButton());
  await user.type(await screen.findByLabelText("Company name"), "Aarohi Retail");
  await pick(user, "Industry", "Retail");
  await pick(user, "Company size", "11–50 employees");
  await user.type(screen.getByLabelText("Website"), "aarohi.in");
  await user.click(continueButton());
  await screen.findByRole("heading", { name: "What will you use Kyra for?" });
};

describe("Onboarding page", () => {
  beforeEach(() => {
    sessionStorage.clear();
    // Default: nothing saved yet; saving works.
    server.use(
      http.get(DRAFT_URL, () => ok({ doc: null })),
      http.put(DRAFT_URL, async ({ request }) => ok({ doc: { ...((await request.json()) as object), updatedAt: new Date().toISOString() } })),
    );
    window.scrollTo = vi.fn() as unknown as typeof window.scrollTo; // not in jsdom
    new AuthStoreManager().setUser(owner);
  });

  it("creates the workspace in one request, invites a teammate and opens the dashboard", async () => {
    let createBody: Record<string, unknown> | undefined;
    let inviteBody: unknown;
    server.use(
      ...workspaceHandlers(),
      http.post(ONBOARDING_URL, async ({ request }) => {
        createBody = (await request.json()) as Record<string, unknown>;
        return ok({ doc: { id: "org1", name: "Aarohi Retail" } }, 201);
      }),
      http.post("*/team", async ({ request }) => {
        inviteBody = await request.json();
        return ok({ doc: { id: "m1" } });
      }),
    );
    const user = userEvent.setup({ delay: null }); // long flow: no pause between keys
    renderPage();

    // Prefilled from the signed-in user.
    expect(await screen.findByLabelText("First name")).toHaveValue("Priya");
    expect(screen.queryByRole("button", { name: "Back" })).not.toBeInTheDocument();
    await fillToGoals(user);
    expect(createBody).toBeUndefined(); // nothing saved before the goals step

    await user.click(screen.getByRole("checkbox", { name: /Sales & leads/ }));
    await user.click(screen.getByRole("checkbox", { name: /WhatsApp marketing/ }));
    await user.click(continueButton());

    expect(await screen.findByRole("heading", { name: "Connect channels" })).toBeInTheDocument();
    expect(createBody).toMatchObject({
      name: "Aarohi Retail",
      industry: "Retail",
      companySize: "11-50",
      website: "aarohi.in",
      currency: "INR",
      firstName: "Priya",
      jobTitle: "Founder / Owner",
      profilePhone: "+919876543210",
      goals: ["sales_leads", "whatsapp_marketing"],
    });
    expect(createBody).not.toHaveProperty("email"); // backend falls back to the owner's email
    // The workspace exists now: no going back to edit it here.
    expect(screen.queryByRole("button", { name: "Back" })).not.toBeInTheDocument();
    expect(sessionStorage.getItem("kyra-onboarding:u1")).toBeNull();

    await user.click(screen.getByRole("button", { name: "Skip Instagram for now" }));
    expect(screen.getByText("Skipped. You can connect it later in Settings.")).toBeInTheDocument();
    await user.click(continueButton());

    expect(await screen.findByRole("heading", { name: "Invite team" })).toBeInTheDocument();
    expect(screen.getByText("Add teammates to collaborate in Aarohi Retail.")).toBeInTheDocument();
    const roleSelect = screen.getByLabelText("Role");
    await waitFor(() => expect(roleSelect).toHaveTextContent("Account manager")); // default role
    await user.click(roleSelect);
    expect(await screen.findByRole("option", { name: "Admin" })).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: "Owner" })).not.toBeInTheDocument();
    await user.keyboard("{Escape}");
    await user.type(screen.getByLabelText("Email address"), "Neha@Aarohi.in");
    await user.click(screen.getByRole("button", { name: "Send invites" }));

    expect(await screen.findByRole("heading", { name: /Your workspace is ready/ })).toBeInTheDocument();
    expect(inviteBody).toEqual({ firstName: "Neha", email: "neha@aarohi.in", accounts: [{ accountId: "acc1", roleId: "r-am" }] });

    await user.click(screen.getByRole("button", { name: "Go to dashboard" }));
    expect(await screen.findByText("Dashboard")).toBeInTheDocument();
    expect(new AuthStoreManager().getUser()?.onboarding).toBe(true);
  });

  it("checks required fields before moving on", async () => {
    const user = userEvent.setup();
    renderPage();
    await user.clear(await screen.findByLabelText("First name"));
    await user.type(screen.getByLabelText("Phone"), "12");
    await user.click(continueButton());

    expect(screen.getByText("Enter your first name.")).toBeInTheDocument();
    expect(screen.getByText("This phone number is too short for India.")).toBeInTheDocument();
    await waitFor(() => expect(screen.getByLabelText("First name")).toHaveFocus());

    await user.type(screen.getByLabelText("First name"), "Priya");
    await user.clear(screen.getByLabelText("Phone"));
    await user.click(continueButton());
    await user.click(await screen.findByRole("button", { name: "Continue" }));
    expect(screen.getByText("Enter your company name.")).toBeInTheDocument();
    expect(screen.getByLabelText("Company name")).toHaveAttribute("aria-required", "true");
    expect(screen.getByLabelText("Website")).not.toHaveAttribute("aria-required");
    expect(screen.getByText("Choose an industry.")).toBeInTheDocument();
    expect(screen.getByText("Choose a company size.")).toBeInTheDocument();

    expect(screen.getByLabelText("Country")).toHaveTextContent("India"); // detected
    await user.type(screen.getByLabelText("GSTIN"), "12345");
    await user.click(continueButton());
    expect(screen.getByText("Enter a valid 15-character GSTIN.")).toBeInTheDocument();
  });

  it("keeps the draft after a refresh", async () => {
    const user = userEvent.setup();
    const first = renderPage();
    await screen.findByLabelText("First name");
    await user.click(continueButton());
    await user.type(await screen.findByLabelText("Company name"), "Aarohi");
    first.unmount();

    renderPage();
    expect(await screen.findByLabelText("Company name")).toHaveValue("Aarohi");
    expect(screen.getByRole("heading", { name: "Company information" })).toBeInTheDocument();
  });

  it("shows the server's reason and stays on goals when the workspace can't be created", async () => {
    server.use(http.post(ONBOARDING_URL, () => fail(409, "ORGANIZATION_EMAIL_TAKEN", "A workspace already uses this email")));
    const user = userEvent.setup();
    renderPage();
    await fillToGoals(user);
    await user.click(continueButton());

    expect(await screen.findByRole("alert")).toHaveTextContent("A workspace already uses this email");
    expect(screen.getByRole("heading", { name: "What will you use Kyra for?" })).toBeInTheDocument();
  });

  it("carries on when the workspace was already created (retry after a lost response)", async () => {
    server.use(...workspaceHandlers(), http.post(ONBOARDING_URL, () => fail(409, "ORGANIZATION_EXISTS")));
    const user = userEvent.setup();
    renderPage();
    await fillToGoals(user);
    await user.click(continueButton());
    expect(await screen.findByRole("heading", { name: "Connect channels" })).toBeInTheDocument();
  });

  it("opens a channel's setup page from the channels step", async () => {
    server.use(...workspaceHandlers(), http.post(ONBOARDING_URL, () => ok({ doc: { id: "org1", name: "A" } }, 201)));
    const user = userEvent.setup();
    renderPage();
    await fillToGoals(user);
    await user.click(continueButton());
    await user.click(await screen.findByRole("button", { name: "Connect with Meta: WhatsApp" }));
    expect(await screen.findByText("WhatsApp setup")).toBeInTheDocument();
  });

  it("keeps a failed invite on screen with the reason", async () => {
    server.use(
      ...workspaceHandlers(),
      http.post(ONBOARDING_URL, () => ok({ doc: { id: "org1", name: "A" } }, 201)),
      http.post("*/team", () => fail(409, "TEAM_MEMBER_EXISTS", "This email already has a Kyra account")),
    );
    const user = userEvent.setup();
    renderPage();
    await fillToGoals(user);
    await user.click(continueButton());
    await user.click(await screen.findByRole("button", { name: "Continue" }));
    await waitFor(() => expect(screen.getByLabelText("Role")).toHaveTextContent("Account manager"));

    await user.type(screen.getByLabelText("Email address"), "priya@aarohi.in");
    await user.click(screen.getByRole("button", { name: "Send invites" }));
    expect(screen.getByText("That's your own email.")).toBeInTheDocument();

    await user.clear(screen.getByLabelText("Email address"));
    await user.type(screen.getByLabelText("Email address"), "taken@aarohi.in");
    await user.click(screen.getByRole("button", { name: "Send invites" }));
    expect(await screen.findByText("This email already has a Kyra account")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Invite team" })).toBeInTheDocument();
  });

  it("saves progress to the database on every Continue", async () => {
    const saves: { step: number; personal: Record<string, string>; company: Record<string, string> }[] = [];
    server.use(
      http.put(DRAFT_URL, async ({ request }) => {
        saves.push((await request.json()) as never);
        return ok({ doc: { updatedAt: new Date().toISOString() } });
      }),
    );
    const user = userEvent.setup();
    renderPage();
    await user.type(await screen.findByLabelText("Phone"), "98765 43210");
    await user.click(continueButton());
    await user.type(await screen.findByLabelText("Company name"), "Aarohi Retail");
    await user.click(continueButton());
    await screen.findByText("Choose an industry.");

    expect(saves).toHaveLength(1); // the invalid company step didn't save
    expect(saves[0]).toMatchObject({ step: 1, personal: { firstName: "Priya", phone: "+919876543210" } });
  });

  it("continues from the saved draft after signing in again", async () => {
    server.use(
      http.get(DRAFT_URL, () =>
        ok({
          doc: {
            step: 1,
            personal: { firstName: "Priya", lastName: "Sharma", phone: "+918820445101" },
            company: { name: "Aarohi Retail", industry: "Retail", country: "India" },
            goals: ["chatbots"],
            updatedAt: new Date().toISOString(),
          },
        }),
      ),
    );
    renderPage();
    expect(await screen.findByLabelText("Company name")).toHaveValue("Aarohi Retail");
    expect(screen.getByLabelText("Industry")).toHaveTextContent("Retail");
    await userEvent.setup().click(screen.getByRole("button", { name: "Back" }));
    expect(await screen.findByLabelText("Phone")).toHaveValue("88204 45101");
    expect(screen.getByLabelText("Last name")).toHaveValue("Sharma");
  });

  it("saves, then logs out", async () => {
    let saved: unknown;
    server.use(
      http.put(DRAFT_URL, async ({ request }) => {
        saved = await request.json();
        return ok({ doc: { updatedAt: new Date().toISOString() } });
      }),
    );
    document.cookie = "_pre_app_au_t*h_t/o*ke*n-pmn=%22t%22; path=/";
    const user = userEvent.setup();
    renderPage();
    await user.type(await screen.findByLabelText("Last name"), "Sharma");
    // The preview beside the form follows what is typed.
    expect(within(screen.getByRole("complementary", { name: "Preview" })).getByText(/Sharma/)).toBeInTheDocument();
    // Desktop: Log out sits at the foot of the step list.
    await user.click(within(screen.getByRole("navigation", { name: "Workspace setup" })).getByRole("button", { name: "Log out" }));

    expect(await screen.findByText("Sign in page")).toBeInTheDocument();
    expect(saved).toMatchObject({ step: 0, personal: { lastName: "Sharma" } });
    expect(document.cookie).not.toContain("_pre_app_au_t*h_t/o*ke*n-pmn=%22t%22");
    expect(new AuthStoreManager().getUser()).toBeNull();
  });

  it("asks before logging out when progress can't be saved", async () => {
    server.use(http.put(DRAFT_URL, () => fail(500)));
    const user = userEvent.setup();
    renderPage();
    await screen.findByLabelText("First name");
    await user.click(within(screen.getByRole("navigation", { name: "Workspace setup" })).getByRole("button", { name: "Log out" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Your progress isn't saved");
    expect(screen.queryByText("Sign in page")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Log out anyway" }));
    expect(await screen.findByText("Sign in page")).toBeInTheDocument();
  });
});
