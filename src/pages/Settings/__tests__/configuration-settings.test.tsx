import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useAccountAccessStore } from "@/stores/account-access.store";
import ConfigurationPage from "../configuration/ConfigurationPage";
import { validateStatus } from "../configuration/components/StatusDialog";
import { statusKeyFrom } from "../configuration/constants/configuration.constants";
import { automationService } from "../configuration/services/automation.service";
import { configurationService } from "../configuration/services/configuration.service";
import { useAutomationStore } from "../configuration/store/automation.store";
import { useConfigurationStore } from "../configuration/store/configuration.store";

// Settings › Configuration: lead statuses, conversation statuses and automations, one page each
// (/settings/configuration/:section, listed in the Settings menu).

const auth = vi.hoisted(() => ({ permissions: ["*"] as string[] }));
const { toastSuccess } = vi.hoisted(() => ({ toastSuccess: vi.fn() }));
vi.mock("@/stores", async (orig) => ({
  ...(await orig<object>()),
  useAuthStore: (pick: (s: unknown) => unknown) => pick({ user: { email: "o@x.com", permissions: auth.permissions }, accountId: "w1" }),
}));
vi.mock("@/services", async (orig) => ({ ...(await orig<object>()), ToastMessageService: class { success = toastSuccess; error = vi.fn(); apiError = vi.fn(); } }));

const LEAD = {
  id: "cfg-lead",
  values: [
    { _id: "b", key: "hot", label: "Hot", color: "#F97316", order: 2, system: false, editable: true, deletable: true },
    { _id: "a", key: "new", label: "New", color: "#22C55E", order: 1, system: true, editable: true, deletable: false },
  ],
};
const CONVO = { id: "cfg-convo", values: [{ _id: "c", key: "open", label: "Open", color: "#3B82F6", order: 1, system: true }] };

const renderPage = (path = "/dashboard/settings/configuration/lead-statuses") =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/dashboard/settings/configuration" element={<ConfigurationPage />} />
        <Route path="/dashboard/settings/configuration/:section" element={<ConfigurationPage />} />
      </Routes>
    </MemoryRouter>,
  );

beforeEach(() => {
  auth.permissions = ["*"];
  toastSuccess.mockClear();
  useAccountAccessStore.setState({ permissions: [] } as never);
  useConfigurationStore.setState({ lists: {}, loading: false, error: false, activeTab: "lead-status" });
  useAutomationStore.setState({ automations: [], loading: false, error: false, isCreating: false } as never);
  vi.spyOn(configurationService, "getConfigurations").mockImplementation(async (params) => ({ status: 200, data: { doc: params.module === "lead" ? LEAD : CONVO } }) as never);
  vi.spyOn(automationService, "getAutomations").mockResolvedValue({ status: 200, data: { docs: [] } } as never);
});
afterEach(() => vi.restoreAllMocks());

describe("status helpers", () => {
  it("makes keys like the server", () => {
    expect(statusKeyFrom(" Follow up! ")).toBe("follow_up");
  });
  it("checks name, duplicates and colour", () => {
    const others = [{ _id: "a", key: "new", label: "New" }];
    expect(validateStatus({ label: "Hot", color: "#F97316" }, others)).toEqual({});
    expect(validateStatus({ label: " ", color: "#F97316" }, others).label).toBeTruthy();
    expect(validateStatus({ label: "new", color: "#F97316" }, others).label).toMatch(/already exists/);
    expect(validateStatus({ label: "!!!", color: "#F97316" }, others).label).toMatch(/letters or numbers/);
    expect(validateStatus({ label: "Hot", color: "red" }, others).color).toBeTruthy();
  });
});

describe("Settings › Configuration", () => {
  it("lists lead statuses in order; system ones can't be deleted", async () => {
    renderPage();
    const list = await screen.findByRole("list", { name: "Lead statuses" });
    const rows = within(list).getAllByRole("listitem");
    expect(rows[0]).toHaveTextContent("New");
    expect(rows[1]).toHaveTextContent("Hot");
    expect(within(rows[0]).queryByRole("button", { name: "Delete New" })).not.toBeInTheDocument();
    expect(within(rows[1]).getByRole("button", { name: "Delete Hot" })).toBeInTheDocument();
  });

  it("adds a status with a name and colour", async () => {
    const create = vi.spyOn(configurationService, "createConfigurationsItem").mockResolvedValue({ status: 201 } as never);
    renderPage();
    await userEvent.click(await screen.findByRole("button", { name: "Add status" }));
    await userEvent.type(screen.getByLabelText(/Status name/), "Follow up");
    expect(screen.getByText("follow_up")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("radio", { name: "#8B5CF6" }));
    // The dialog's submit (the page's own "Add status" button is behind it).
    await userEvent.click(screen.getAllByRole("button", { name: "Add status" }).at(-1)!);
    await waitFor(() => expect(create).toHaveBeenCalledWith("cfg-lead", { label: "Follow up", color: "#8B5CF6" }));
    expect(toastSuccess).toHaveBeenCalledWith("Follow up added");
  });

  it("refuses a duplicate name before calling the API", async () => {
    const create = vi.spyOn(configurationService, "createConfigurationsItem");
    renderPage();
    await userEvent.click(await screen.findByRole("button", { name: "Add status" }));
    await userEvent.type(screen.getByLabelText(/Status name/), "hot");
    await userEvent.click(screen.getAllByRole("button", { name: "Add status" }).at(-1)!);
    expect(await screen.findByText("A status with this name already exists.")).toBeInTheDocument();
    expect(create).not.toHaveBeenCalled();
  });

  it("deletes a custom status after confirming", async () => {
    const remove = vi.spyOn(configurationService, "deleteConfigurationItem").mockResolvedValue({ status: 200 } as never);
    renderPage();
    await userEvent.click(await screen.findByRole("button", { name: "Delete Hot" }));
    await userEvent.click(screen.getByRole("button", { name: "Delete status" }));
    await waitFor(() => expect(remove).toHaveBeenCalledWith("cfg-lead", "b"));
  });

  it("opens each section from its address; old links redirect", async () => {
    const first = renderPage("/dashboard/settings/configuration");
    expect(await screen.findByRole("heading", { level: 1, name: /Lead statuses/ })).toBeInTheDocument();
    first.unmount();
    const second = renderPage("/dashboard/settings/configuration?tab=conversation-status");
    expect(await screen.findByRole("list", { name: "Conversation statuses" })).toHaveTextContent("Open");
    second.unmount();
    renderPage("/dashboard/settings/configuration/automations");
    expect(await screen.findByText("No automations yet")).toBeInTheDocument();
    expect(screen.queryByRole("tablist")).not.toBeInTheDocument();
  });

  it("is read-only without configuration.edit", async () => {
    auth.permissions = ["configuration.view"];
    renderPage();
    await screen.findByRole("list", { name: "Lead statuses" });
    expect(screen.queryByRole("button", { name: "Add status" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Edit|Delete|Move/ })).not.toBeInTheDocument();
  });
});

describe("automations", () => {
  it("editing keeps a paused automation paused", async () => {
    const update = vi.spyOn(automationService, "updateAutomation").mockResolvedValue({ status: 200, data: {} } as never);
    const paused = { id: "x1", name: "Assign", trigger: "lead_created", conditions: [], actions: [{ type: "create_task", config: { title: "Call" } }], isActive: false, status: "published", createdAt: "" } as const;
    useAutomationStore.setState({ automations: [paused] } as never);
    useAutomationStore.getState().startEditing(paused as never);
    await useAutomationStore.getState().saveAutomation("w1", { name: "Assign", status: "published" });
    expect(update.mock.calls[0][0].data).not.toHaveProperty("isActive");
    expect(useAutomationStore.getState().automations[0].isActive).toBe(false);
  });
});
