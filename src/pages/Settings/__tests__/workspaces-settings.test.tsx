import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AccountService } from "@/services/account.service";
import { useAccountsStore } from "@/stores/accounts.store";
import WorkspacesSettingsPage, { validateWorkspace, workspaceErrorFor } from "../workspaces/WorkspacesSettingsPage";

// Settings › Workspaces: cards like the workspace picker, create / edit / delete.

const auth = vi.hoisted(() => ({ permissions: ["*"] as string[], accountId: "w1" }));
const { navigate, toastSuccess, setAccountName } = vi.hoisted(() => ({ navigate: vi.fn(), toastSuccess: vi.fn(), setAccountName: vi.fn() }));
vi.mock("react-router-dom", async (orig) => ({ ...(await orig<object>()), useNavigate: () => navigate }));
vi.mock("@/stores", async (orig) => ({
  ...(await orig<object>()),
  useAuthStore: (pick: (s: unknown) => unknown) => pick({ user: { email: "o@x.com", permissions: auth.permissions }, accountId: auth.accountId }),
  AuthStoreManager: class {
    setUser = vi.fn();
    setAccountName = setAccountName;
    setAccountId = vi.fn();
  },
}));
vi.mock("@/services", async (orig) => ({ ...(await orig<object>()), ToastMessageService: class { success = toastSuccess; error = vi.fn(); apiError = vi.fn(); } }));

const sub = vi.hoisted(() => ({ value: { limits: { accounts: 5 }, usage: { accounts: 2 }, plan: { name: "Pro" }, loading: false } as Record<string, unknown> }));
vi.mock("@/hooks/useSubscription", () => ({ useSubscription: () => sub.value }));

const WORKSPACES = [
  { id: "w2", accountName: "Beta Support", email: "beta@x.com", status: "active", createdAt: "2026-01-01T00:00:00.000Z" },
  { id: "w1", accountName: "Acme Sales", email: "acme@x.com", status: "active", createdAt: "2026-01-01T00:00:00.000Z" },
];

const renderPage = (path = "/dashboard/settings/workspace") => render(<MemoryRouter initialEntries={[path]}><WorkspacesSettingsPage /></MemoryRouter>);

beforeEach(() => {
  auth.permissions = ["*"];
  auth.accountId = "w1";
  navigate.mockClear();
  toastSuccess.mockClear();
  setAccountName.mockClear();
  useAccountsStore.setState({ accounts: [], totalAccounts: null } as never);
  vi.spyOn(AccountService.prototype, "getAccounts").mockResolvedValue({ data: { docs: WORKSPACES } } as never);
  vi.spyOn(AccountService.prototype, "getWorkspaceSummaries").mockResolvedValue({
    data: { docs: [{ id: "w1", memberCount: 5, plan: "Pro", lastActiveAt: new Date().toISOString() }] },
  } as never);
});
afterEach(() => vi.restoreAllMocks());

describe("helpers", () => {
  it("validates name and email", () => {
    expect(validateWorkspace({ accountName: " a ", email: "bad" })).toEqual({ accountName: expect.any(String), email: expect.any(String) });
    expect(validateWorkspace({ accountName: "Acme", email: "a@b.co" })).toEqual({});
    expect(validateWorkspace({ accountName: "x".repeat(61), email: "a@b.co" }).accountName).toMatch(/under 60/);
  });
  it("puts server errors on the right field", () => {
    expect(workspaceErrorFor({ status: 409, code: "WORKSPACE_EMAIL_TAKEN", message: "taken" })).toEqual({ email: "taken" });
    expect(workspaceErrorFor({ status: 400, code: "WORKSPACE_INVALID", message: "Enter a workspace name" })).toEqual({ accountName: "Enter a workspace name" });
    expect(workspaceErrorFor({ status: 403, message: "Workspace limit reached" }).form).toMatch(/limit/);
  });
});

describe("Settings › Workspaces", () => {
  it("lists workspaces with the current one first", async () => {
    renderPage();
    const list = await screen.findByRole("list", { name: "Workspaces" });
    const cards = within(list).getAllByRole("listitem");
    expect(cards[0]).toHaveTextContent("Acme Sales");
    expect(cards[0]).toHaveTextContent("Current");
    expect(cards[0]).toHaveTextContent("Pro");
    expect(cards[0]).toHaveTextContent("5 members");
    expect(cards[1]).toHaveTextContent("Beta Support");
    await userEvent.click(screen.getByRole("button", { name: "Open Beta Support" }));
    expect(navigate).toHaveBeenCalledWith(expect.stringMatching(/w2$/));
  });

  it("creates a workspace, checking the fields first", async () => {
    const create = vi.spyOn(AccountService.prototype, "createAccount").mockResolvedValue({ data: { doc: { id: "w3", accountName: "Gamma", email: "g@x.com" } } } as never);
    renderPage();
    await userEvent.click(await screen.findByRole("button", { name: "Create workspace" }));
    const dialog = await screen.findByRole("dialog");
    await userEvent.click(within(dialog).getByRole("button", { name: "Create workspace" }));
    expect(within(dialog).getByText(/Enter a workspace name/)).toBeInTheDocument();
    expect(create).not.toHaveBeenCalled();

    await userEvent.type(within(dialog).getByLabelText("Workspace name"), "Gamma");
    await userEvent.type(within(dialog).getByLabelText("Workspace email"), "G@x.com");
    await userEvent.click(within(dialog).getByRole("button", { name: "Create workspace" }));
    expect(create).toHaveBeenCalledWith({ accountName: "Gamma", email: "g@x.com" });
    await waitFor(() => expect(toastSuccess).toHaveBeenCalledWith("Gamma created"));
  });

  it("shows a taken email on the email field", async () => {
    vi.spyOn(AccountService.prototype, "createAccount").mockRejectedValue({ status: 409, code: "WORKSPACE_EMAIL_TAKEN", message: "A workspace already uses this email." });
    renderPage("/dashboard/settings/workspace?create=1");
    const dialog = await screen.findByRole("dialog");
    await userEvent.type(within(dialog).getByLabelText("Workspace name"), "Gamma");
    await userEvent.type(within(dialog).getByLabelText("Workspace email"), "acme@x.com");
    await userEvent.click(within(dialog).getByRole("button", { name: "Create workspace" }));
    expect(await within(dialog).findByText("A workspace already uses this email.")).toBeInTheDocument();
    expect(within(dialog).getByLabelText("Workspace email")).toHaveAttribute("aria-invalid", "true");
  });

  it("renames the current workspace and updates the name in the app", async () => {
    const update = vi.spyOn(AccountService.prototype, "updateAccount").mockResolvedValue({ data: { doc: { ...WORKSPACES[1], accountName: "Acme Global" } } } as never);
    renderPage();
    await userEvent.click(await screen.findByRole("button", { name: "Edit Acme Sales" }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByRole("button", { name: "Save changes" })).toBeDisabled();
    const name = within(dialog).getByLabelText("Workspace name");
    await userEvent.clear(name);
    await userEvent.type(name, "Acme Global");
    await userEvent.click(within(dialog).getByRole("button", { name: "Save changes" }));
    expect(update).toHaveBeenCalledWith("w1", { accountName: "Acme Global", email: "acme@x.com" });
    await waitFor(() => expect(setAccountName).toHaveBeenCalledWith("Acme Global"));
  });

  it("deletes only after the name is typed", async () => {
    const del = vi.spyOn(AccountService.prototype, "deleteAccount").mockResolvedValue({ data: { doc: { id: "w2" } } } as never);
    renderPage();
    await userEvent.click(await screen.findByRole("button", { name: "Delete Beta Support" }));
    const dialog = await screen.findByRole("dialog");
    const go = within(dialog).getByRole("button", { name: "Delete workspace" });
    expect(go).toBeDisabled();
    await userEvent.type(within(dialog).getByLabelText(/to confirm/), "beta support");
    await userEvent.click(go);
    expect(del).toHaveBeenCalledWith("w2");
    await waitFor(() => expect(screen.queryByText("Beta Support")).not.toBeInTheDocument());
  });

  it("won't delete the workspace you're in", async () => {
    const del = vi.spyOn(AccountService.prototype, "deleteAccount");
    renderPage();
    await userEvent.click(await screen.findByRole("button", { name: "Delete Acme Sales" }));
    expect(await screen.findByText(/Open another workspace first/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Delete workspace" })).not.toBeInTheDocument();
    expect(del).not.toHaveBeenCalled();
  });

  it("hides actions without permission", async () => {
    auth.permissions = ["accounts.view"];
    renderPage("/dashboard/settings/workspace?create=1");
    await screen.findByRole("list", { name: "Workspaces" });
    expect(screen.queryByRole("button", { name: "Create workspace" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Edit / })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Delete / })).not.toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("shows the plan limit and blocks Create when it's reached", async () => {
    sub.value = { limits: { accounts: 2 }, usage: { accounts: 2 }, plan: { name: "Starter" }, loading: false };
    renderPage("/dashboard/settings/workspace?create=1");
    await screen.findByRole("list", { name: "Workspaces" });
    expect(screen.getByText(/2 of 2 workspaces used on your Starter plan/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Create workspace" })).toBeDisabled();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    sub.value = { limits: { accounts: 5 }, usage: { accounts: 2 }, plan: { name: "Pro" }, loading: false };
  });

  it("offers a retry when the list fails", async () => {
    vi.spyOn(AccountService.prototype, "getAccounts").mockRejectedValueOnce({ status: 500, message: "down" });
    renderPage();
    await userEvent.click(await screen.findByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("list", { name: "Workspaces" })).toBeInTheDocument();
  });
});
