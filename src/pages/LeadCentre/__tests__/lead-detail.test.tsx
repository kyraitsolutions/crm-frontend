import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({
  getLead: vi.fn(),
  updateLead: vi.fn(),
  getLeadSummary: vi.fn(),
}));
vi.mock("@/pages/LeadCentre/services/lead.service", () => ({ leadService: api }));
vi.mock("notistack", async (importOriginal) => ({
  ...(await importOriginal<typeof import("notistack")>()),
  enqueueSnackbar: () => undefined,
}));

import { PERMISSIONS } from "@/rbac";
import { useAuthStore } from "@/stores";
import { useAccountAccessStore } from "@/stores/account-access.store";
import { useTeamsStore } from "@/stores/team.store";
import { useConfigurationStore } from "@/pages/Settings/configuration/store/configuration.store";
import { useActivityLogStore } from "@/pages/Settings/activityLogs/store/activity-logs.store";
import { useLeadsStore } from "../store/lead.store";
import LeadDetailPage from "../pages/LeadDetails.page";

const LEAD = {
  id: "l1",
  accountId: "acc1",
  name: "Ananya Rao",
  email: "ananya@northstar.example",
  phone: "+91 98765 43210",
  company: "Northstar Studio",
  stage: "qualified",
  status: "active",
  source: { name: "Web form" },
  assignedTo: { userId: "u2", firstName: "Aanya", profilePicture: "" },
  notes: [],
  emails: [],
  tags: [],
  createdAt: "2026-12-01T10:00:00.000Z",
  updatedAt: "2026-12-07T10:00:00.000Z",
};

const STAGES = ["New", "Contacted", "Qualified", "Proposal", "Won", "Lost"].map((label, order) => ({
  _id: `s${order}`,
  key: label.toLowerCase(),
  label,
  order,
}));

const TEAM = [
  { userId: "u1", email: "me@kyra.test", userProfile: { firstName: "Sam", lastName: "Lee" } },
  { userId: "u2", email: "aanya@kyra.test", userProfile: { firstName: "Aanya", lastName: "Sharma" } },
];

const renderPage = () =>
  render(
    <MemoryRouter initialEntries={["/dashboard/account/acc1/leads/l1/lead-details"]}>
      <Routes>
        <Route path="/dashboard/account/:accountId/leads/:leadId/lead-details" element={<LeadDetailPage />} />
        <Route path="/dashboard/account/:accountId/leads" element={<p>Leads list</p>} />
      </Routes>
    </MemoryRouter>,
  );

beforeEach(() => {
  vi.clearAllMocks();
  useAuthStore.setState({ accountId: "acc1", user: { id: "u1", firstName: "Sam" } } as never);
  useAccountAccessStore.setState({ permissions: [PERMISSIONS.LEADS.VIEW, PERMISSIONS.LEADS.UPDATE] } as never);
  useTeamsStore.setState({ getTeams: vi.fn().mockResolvedValue(TEAM) } as never);
  useConfigurationStore.setState({ getConfigurationByType: vi.fn().mockResolvedValue(STAGES) } as never);
  useActivityLogStore.setState({ logs: [], loading: false, fetchLeadLogs: vi.fn().mockResolvedValue(undefined) } as never);
  useLeadsStore.setState({ selectedLead: null, leads: [] } as never);
  api.getLead.mockResolvedValue({ status: 200, data: { doc: LEAD } });
  api.updateLead.mockResolvedValue({ status: 200, data: {}, message: "ok" });
});

describe("Lead details page", () => {
  it("shows the lead, its stage and quick actions with working links", async () => {
    renderPage();
    expect(await screen.findByRole("heading", { level: 1, name: "Ananya Rao" })).toBeInTheDocument();
    expect(screen.getByText("Lead · Qualified")).toBeInTheDocument();
    // Same actions in the header (640px+) and the bar pinned to the bottom on phones.
    for (const name of ["Lead actions", "Quick actions"]) {
      const actions = screen.getByRole("group", { name });
      expect(within(actions).getByRole("link", { name: "WhatsApp" })).toHaveAttribute("href", "https://wa.me/919876543210");
      expect(within(actions).getByRole("link", { name: "Call" })).toHaveAttribute("href", "tel:+919876543210");
      expect(within(actions).getByRole("button", { name: "Convert" })).toBeDisabled();
    }

    const stages = screen.getByRole("list", { name: "Lead stage" });
    expect(within(stages).getByRole("button", { name: /Qualified/ })).toHaveAttribute("aria-current", "step");

    const contact = screen.getByRole("region", { name: "Contact info" });
    expect(within(contact).getByText("Northstar Studio")).toBeInTheDocument();
    expect(await within(contact).findByText("Aanya Sharma")).toBeInTheDocument();
  });

  it("messages the WhatsApp number (mobile) when it differs from the phone", async () => {
    api.getLead.mockResolvedValue({ status: 200, data: { doc: { ...LEAD, mobile: "+91 91234 56789" } } });
    renderPage();
    await screen.findByRole("heading", { level: 1, name: "Ananya Rao" });
    const actions = screen.getByRole("group", { name: "Lead actions" });
    expect(within(actions).getByRole("link", { name: "WhatsApp" })).toHaveAttribute("href", "https://wa.me/919123456789");
  });

  it("explains a missing number instead of a dead WhatsApp button", async () => {
    const user = userEvent.setup();
    api.getLead.mockResolvedValue({ status: 200, data: { doc: { ...LEAD, phone: "", mobile: "" } } });
    renderPage();
    await screen.findByRole("heading", { level: 1, name: "Ananya Rao" });
    const button = within(screen.getByRole("group", { name: "Lead actions" })).getByRole("button", { name: "WhatsApp" });
    expect(button).toBeEnabled();
    await user.click(button);
  });

  it("moves the lead to another stage", async () => {
    const user = userEvent.setup();
    renderPage();
    const stages = await screen.findByRole("list", { name: "Lead stage" });
    await user.click(within(stages).getByRole("button", { name: /Won/ }));
    expect(api.updateLead).toHaveBeenCalledWith("acc1", { id: "l1", stage: "won" });
    await waitFor(() => expect(within(stages).getByRole("button", { name: /Won/ })).toHaveAttribute("aria-current", "step"));
  });

  it("shows tags under the name and saves new ones from the header", async () => {
    const user = userEvent.setup();
    api.getLead.mockResolvedValue({ status: 200, data: { doc: { ...LEAD, tags: ["enterprise"] } } });
    renderPage();
    const header = (await screen.findByRole("heading", { level: 1, name: LEAD.name })).closest("header")!;
    expect(within(within(header).getByRole("list", { name: "Tags" })).getByText("enterprise")).toBeInTheDocument();

    await user.click(within(header).getByRole("button", { name: "Edit tags" }));
    const dialog = await screen.findByRole("dialog", { name: "Edit tags" });
    await user.type(within(dialog).getByRole("textbox", { name: "New tag" }), "demo booked{Enter}");
    await user.click(within(dialog).getByRole("button", { name: "Save" }));
    expect(api.updateLead).toHaveBeenCalledWith("acc1", { id: "l1", tags: ["enterprise", "demo booked"] });
    expect(await within(header).findByText("demo booked")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Tags" })).not.toBeInTheDocument();
  });

  it("calls a lead without a name Visitor, with a person icon instead of a question mark", async () => {
    api.getLead.mockResolvedValue({ status: 200, data: { doc: { ...LEAD, name: "", email: "", phone: "" } } });
    renderPage();
    const heading = await screen.findByRole("heading", { level: 1, name: "Visitor" });
    expect(heading.closest("header")!.textContent).not.toContain("?");
  });

  it("edits a contact field inline", async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole("button", { name: "Edit company" }));
    const input = screen.getByRole("textbox", { name: "Company" });
    await user.clear(input);
    await user.type(input, "Northstar Labs{Enter}");
    expect(api.updateLead).toHaveBeenCalledWith("acc1", { id: "l1", company: "Northstar Labs" });
    expect(await screen.findByText("Northstar Labs")).toBeInTheDocument();
  });

  it("adds a note and shows it under Notes", async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole("tab", { name: /Notes/ }));
    expect(screen.getByText("No notes yet")).toBeInTheDocument();
    await user.type(screen.getByLabelText("Write a note"), "Asked for pricing");
    await user.click(screen.getByRole("button", { name: "Add note" }));

    const payload = api.updateLead.mock.calls[0][1];
    expect(payload.notes).toEqual([expect.objectContaining({ activitySource: "note", message: "Asked for pricing", createdBy: "u1" })]);
    expect(await screen.findByText("Asked for pricing")).toBeInTheDocument();
    expect(screen.getByText("You")).toBeInTheDocument();
  });

  it("logs a call from the Calls tab", async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole("tab", { name: /Calls/ }));
    expect(screen.getByText("No calls logged")).toBeInTheDocument();
    await user.type(screen.getByLabelText("Write a note"), "Called, will decide Friday");
    await user.click(screen.getByRole("button", { name: "Add note" }));
    expect(api.updateLead.mock.calls[0][1].notes).toEqual([
      expect.objectContaining({ activitySource: "phone_call", message: "Called, will decide Friday" }),
    ]);
    expect(await screen.findByText("Called, will decide Friday")).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /Calls/ })).toHaveTextContent("1");
  });

  it("is read-only without the edit permission", async () => {
    useAccountAccessStore.setState({ permissions: [PERMISSIONS.LEADS.VIEW] } as never);
    renderPage();
    await screen.findByRole("heading", { level: 1, name: "Ananya Rao" });
    expect(screen.queryByRole("button", { name: "Edit company" })).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Write a note")).not.toBeInTheDocument();
    expect(within(screen.getByRole("list", { name: "Lead stage" })).getByRole("button", { name: /Won/ })).toBeDisabled();
  });

  it("explains a missing lead and offers a way back", async () => {
    api.getLead.mockRejectedValue({ status: 404, message: "Lead not found" });
    renderPage();
    expect(await screen.findByRole("heading", { name: "Lead not found" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to leads" })).toHaveAttribute("href", "/dashboard/account/acc1/leads");
  });

  it("lets the user retry after a failed load", async () => {
    const user = userEvent.setup();
    api.getLead.mockRejectedValueOnce({ status: 500, message: "boom" });
    renderPage();
    await user.click(await screen.findByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("heading", { level: 1, name: "Ananya Rao" })).toBeInTheDocument();
  });

  it("generates an AI summary with the next step", async () => {
    const user = userEvent.setup();
    api.getLeadSummary.mockResolvedValue({
      status: 200,
      data: { doc: { summary: "Wants a demo next week.", lead_temperature: "Hot", key_requirements: ["Website redesign"], objections: [], next_action: "Schedule a demo call" } },
    });
    renderPage();
    await user.click(await screen.findByRole("button", { name: "Generate summary" }));
    expect(await screen.findByText("Wants a demo next week.")).toBeInTheDocument();
    expect(screen.getByText("Schedule a demo call")).toBeInTheDocument();
    expect(screen.getByText("hot lead")).toBeInTheDocument();
    expect(screen.getByText("Website redesign")).toBeInTheDocument();
  });
});
