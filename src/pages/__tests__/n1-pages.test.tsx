import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AccountService } from "@/services/account.service";
import { InvitationService } from "@/services/invitation.service";
import { useAccountsStore } from "@/stores/accounts.store";
import DashboardHomePage, { activeLabel, initials } from "../Dashboard/DashboardHomePage";
import { AcceptInvitationPage, problemFor } from "../Invitation/AcceptInvitationPage";
import { LEGAL_SECTIONS, LegalPage } from "../Legal/LegalPage";

// Figma N1: workspace picker (01/02), accept team invitation (03), Terms & Privacy (04).

vi.mock("@/components/shell/kyra-bare-frame", () => ({ KyraBareFrame: ({ children }: { children: ReactNode }) => <div>{children}</div> }));
const { navigate, clearSession } = vi.hoisted(() => ({ navigate: vi.fn(), clearSession: vi.fn() }));
vi.mock("react-router-dom", async (orig) => ({ ...(await orig<object>()), useNavigate: () => navigate }));
vi.mock("@/pages/Auth/utils/auth-session", () => ({ clearSession }));
const auth = vi.hoisted(() => ({ user: null as null | { email: string; firstName?: string } }));
vi.mock("@/stores", async (orig) => ({
  ...(await orig<object>()),
  useAuthStore: (pick?: (s: { user: typeof auth.user }) => unknown) => (pick ? pick({ user: auth.user }) : { user: auth.user }),
  AuthStoreManager: class {
    setUser = vi.fn();
    setAccountName = vi.fn();
    setAccountId = vi.fn();
  },
}));

const sub = vi.hoisted(() => ({ value: { limits: { accounts: 5 }, usage: { accounts: 2 }, plan: { name: "Pro" }, loading: false } as Record<string, unknown> }));
vi.mock("@/hooks/useSubscription", () => ({ useSubscription: () => sub.value }));

const renderAt = (ui: ReactNode) => render(<MemoryRouter>{ui}</MemoryRouter>);

beforeEach(() => {
  navigate.mockClear();
  clearSession.mockClear();
  auth.user = null;
});
afterEach(() => vi.restoreAllMocks());

describe("workspace picker", () => {
  it("formats initials and activity", () => {
    expect(initials("acme sales team")).toBe("AS");
    expect(initials("  ")).toBe("W");
    const now = new Date("2026-12-10T12:00:00");
    expect(activeLabel("2026-12-10T08:00:00", now)).toBe("Active today");
    expect(activeLabel("2026-12-09T23:00:00", now)).toBe("Active yesterday");
    expect(activeLabel("2026-12-07T10:00:00", now)).toBe("Active 3 days ago");
    expect(activeLabel("2026-10-10T10:00:00", now)).toBe("Active 2 months ago");
    expect(activeLabel(null, now)).toBeNull();
    expect(activeLabel("nope", now)).toBeNull();
  });

  it("lists workspaces with plan and members, and opens the most recent from a shortcut", async () => {
    auth.user = { email: "a@x.com", firstName: "Asha", permissions: ["*"] } as never;
    useAccountsStore.setState({
      accounts: [
        { id: "a1", accountName: "Acme Sales", email: "a@x.com" },
        { id: "a2", accountName: "Beta Support", email: "b@x.com" },
      ],
    } as never);
    vi.spyOn(AccountService.prototype, "getWorkspaceSummaries").mockResolvedValue({
      data: {
        docs: [
          { id: "a1", memberCount: 4, plan: "Pro", lastActiveAt: "2020-01-01T00:00:00Z" },
          { id: "a2", memberCount: 1, plan: "Starter trial", lastActiveAt: new Date().toISOString() },
        ],
      },
    } as never);

    renderAt(<DashboardHomePage />);
    expect(screen.getByRole("heading", { name: "Welcome back, Asha" })).toBeInTheDocument();
    expect(await screen.findByText("Pro")).toBeInTheDocument();
    expect(screen.getByText("Starter trial")).toBeInTheDocument();
    expect(screen.getByText(/4 members/)).toBeInTheDocument();
    // Create opens a dialog on the picker itself (Settings needs a workspace to be open).
    expect(screen.getByText(/2 of 5 workspaces used on your Pro plan/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /Create workspace/ }));
    expect(await screen.findByRole("dialog", { name: "Create workspace" })).toBeInTheDocument();
    await userEvent.keyboard("{Escape}");

    await userEvent.click(screen.getByRole("button", { name: /Inbox/ }));
    expect(navigate).toHaveBeenCalledWith(expect.stringMatching(/a2.*\/live-chat$/));

    await userEvent.click(screen.getByRole("button", { name: "Open Acme Sales" }));
    expect(navigate).toHaveBeenLastCalledWith(expect.stringMatching(/a1$/));
  });
});

describe("workspace picker plan limit", () => {
  it("disables Create and offers an upgrade when the plan is full", async () => {
    auth.user = { email: "a@x.com", permissions: ["*"] } as never;
    sub.value = { limits: { accounts: 2 }, usage: { accounts: 2 }, plan: { name: "Starter" }, loading: false };
    useAccountsStore.setState({ accounts: [{ id: "a1", accountName: "Acme", email: "a@x.com" }] } as never);
    vi.spyOn(AccountService.prototype, "getWorkspaceSummaries").mockResolvedValue({ data: { docs: [] } } as never);
    renderAt(<DashboardHomePage />);
    expect(await screen.findByRole("button", { name: /Create workspace/ })).toBeDisabled();
    expect(screen.getByRole("link", { name: "Upgrade to add more" })).toHaveAttribute("href", "/dashboard/settings/subscription");
    sub.value = { limits: { accounts: 5 }, usage: { accounts: 2 }, plan: { name: "Pro" }, loading: false };
  });
});

describe("accept team invitation", () => {
  const invite = { email: "new@x.com", inviterName: "Riya", workspaceName: "Acme", roleName: "Agent", status: "PENDING" as const };

  beforeEach(() => window.history.replaceState(null, "", "/invite#token=tok123"));

  it("maps errors to friendly copy", () => {
    expect(problemFor({ status: 410, code: "INVITE_EXPIRED", message: "" }).title).toMatch(/expired/);
    expect(problemFor({ status: 404, code: "INVITE_INVALID", message: "" }).title).toMatch(/isn't valid/);
    expect(problemFor(undefined).title).toMatch(/Couldn't open/);
  });

  it("removes the token from the address bar and shows the invitation", async () => {
    const check = vi.spyOn(InvitationService.prototype, "check").mockResolvedValue({ data: { doc: invite } } as never);
    renderAt(<AcceptInvitationPage />);
    expect(await screen.findByText("Riya invited you to Acme")).toBeInTheDocument();
    expect(screen.getByText("Agent")).toBeInTheDocument();
    expect(check).toHaveBeenCalledWith("tok123");
    expect(window.location.hash).toBe("");
  });

  it("accepts and shows the joined state", async () => {
    vi.spyOn(InvitationService.prototype, "check").mockResolvedValue({ data: { doc: invite } } as never);
    vi.spyOn(InvitationService.prototype, "accept").mockResolvedValue({ data: { doc: { email: invite.email, needsPassword: false } } } as never);
    auth.user = { email: "someone-else@x.com" };
    renderAt(<AcceptInvitationPage />);
    await userEvent.click(await screen.findByRole("button", { name: "Accept" }));
    expect(await screen.findByText("You're in Acme")).toBeInTheDocument();
    expect(clearSession).toHaveBeenCalled();
  });

  it("sends a new user to set a password", async () => {
    vi.spyOn(InvitationService.prototype, "check").mockResolvedValue({ data: { doc: invite } } as never);
    vi.spyOn(InvitationService.prototype, "accept").mockResolvedValue({ data: { doc: { email: invite.email, needsPassword: true, setPasswordToken: "pw1" } } } as never);
    const assign = vi.fn();
    vi.spyOn(window, "location", "get").mockReturnValue({ hash: "#token=tok123", search: "", pathname: "/invite", assign } as Location);
    renderAt(<AcceptInvitationPage />);
    await userEvent.click(await screen.findByRole("button", { name: "Accept" }));
    await waitFor(() => expect(assign).toHaveBeenCalledWith("/reset-password#token=pw1"));
  });

  it("declines", async () => {
    vi.spyOn(InvitationService.prototype, "check").mockResolvedValue({ data: { doc: invite } } as never);
    const decline = vi.spyOn(InvitationService.prototype, "decline").mockResolvedValue({ data: { doc: { declined: true } } } as never);
    renderAt(<AcceptInvitationPage />);
    await userEvent.click(await screen.findByRole("button", { name: "Decline" }));
    expect(await screen.findByText("Invitation declined")).toBeInTheDocument();
    expect(decline).toHaveBeenCalledWith("tok123");
  });

  it("explains an expired link", async () => {
    vi.spyOn(InvitationService.prototype, "check").mockRejectedValue({ status: 410, code: "INVITE_EXPIRED", message: "gone" });
    renderAt(<AcceptInvitationPage />);
    expect(await screen.findByText("This invitation has expired")).toBeInTheDocument();
  });

  it("explains a missing token without calling the server", async () => {
    window.history.replaceState(null, "", "/invite");
    const check = vi.spyOn(InvitationService.prototype, "check");
    renderAt(<AcceptInvitationPage />);
    expect(await screen.findByText("This invitation link isn't valid")).toBeInTheDocument();
    expect(check).not.toHaveBeenCalled();
  });
});

describe("Terms & Privacy", () => {
  it("shows the draft notice and a contents list linking each section", () => {
    renderAt(<LegalPage section="privacy" />);
    expect(screen.getByRole("heading", { level: 1, name: "Terms & Privacy" })).toBeInTheDocument();
    expect(screen.getByRole("note")).toHaveTextContent(/approved legal copy required/);
    const nav = screen.getByRole("navigation", { name: "On this page" });
    for (const s of LEGAL_SECTIONS) expect(nav.querySelector(`a[href="#${s.id}"]`)).not.toBeNull();
    expect(document.getElementById("terms")).not.toBeNull();
    expect(document.getElementById("privacy")).not.toBeNull();
  });
});
