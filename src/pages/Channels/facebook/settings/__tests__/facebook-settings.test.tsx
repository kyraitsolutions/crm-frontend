import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { FACEBOOK_PATHS } from "@/constants/routes/facebook.path";

import { Facebook } from "../../pages/FacebookPage";
import { MetaRouteGuard } from "../../routes/MetaRouteGuard";
import FacebookConnectionPage from "../FacebookConnectionPage";
import FacebookOverviewPage from "../FacebookOverviewPage";
import type { TFacebookOverview } from "../facebook-overview.api";
import { activeFacebookLink, facebookGroupsFor } from "../facebook-settings-nav";

const { perms, store, getIntegration, meta, fetchOverview, toastError, toastSuccess } = vi.hoisted(() => ({
  perms: { list: ["facebook.view", "facebook.edit"] as string[] },
  store: { integration: null as unknown },
  getIntegration: vi.fn(),
  meta: { connect: vi.fn(), disconnect: vi.fn(), setActivePage: vi.fn() },
  fetchOverview: vi.fn(),
  toastError: vi.fn(),
  toastSuccess: vi.fn(),
}));

vi.mock("@/stores", () => ({ useAuthStore: (pick: (s: { accountId: string }) => unknown) => pick({ accountId: "acc1" }) }));
vi.mock("@/stores/account-access.store", () => ({ useAccountAccessStore: (pick: (s: { permissions: string[] }) => unknown) => pick({ permissions: perms.list }) }));
vi.mock("@/stores/integration.store", () => ({
  useIntegrationStore: (pick: (s: { integration: unknown; getIntegration: typeof getIntegration }) => unknown) => pick({ integration: store.integration, getIntegration }),
}));
vi.mock("../../services/meta.service", () => ({ metaService: meta }));
vi.mock("../facebook-overview.api", () => ({ facebookOverviewApi: { fetchOverview } }));
vi.mock("@/services", async (orig) => ({ ...(await orig<object>()), ToastMessageService: class { success = toastSuccess; error = toastError; } }));

const PAGES = [
  { id: "p1", name: "Studio North", category: "Interior design", link: "https://facebook.com/studionorth", picture: null, webhookSubscribed: true, instagram: { id: "ig1", username: "studionorth" } },
  { id: "p2", name: "Kyra Partners", category: "Consulting", link: null, picture: null, webhookSubscribed: false },
];
const connected = (activePageId = "p1") => ({
  id: "int1",
  provider: "facebook",
  connected: true,
  data: { integrationId: "int1", facebookPages: PAGES, activePageId, isConnected: true, webhookSubscribed: true, onboardingCompleted: true, connectedAt: "2026-11-02T10:00:00Z" },
});

const OVERVIEW: TFacebookOverview = {
  checkedAt: new Date().toISOString(),
  period: 30,
  timezone: "Asia/Kolkata",
  pages: [
    { id: "p1", name: "Studio North", picture: null, category: null, link: null, active: true, webhookSubscribed: true, instagram: { id: "ig1", username: "studionorth" }, leads: 112 },
    { id: "p2", name: "Kyra Partners", picture: null, category: null, link: null, active: false, webhookSubscribed: false, instagram: null, leads: 22 },
  ],
  leads: { current: 134, previous: 128, change: 4.7, daily: [{ date: "2026-12-19", leads: 4 }, { date: "2026-12-20", leads: 6 }], unassigned: 0 },
  forms: {
    activePageId: "p1",
    total: 8,
    active: 6,
    items: [
      { id: "f1", name: "Request a demo", status: "ACTIVE", metaLeads: 300, leads: 74, createdTime: null },
      { id: "f2", name: "Product inquiry", status: "ACTIVE", metaLeads: 90, leads: 38, createdTime: null },
    ],
    warning: null,
  },
  recent: [{ id: "l1", name: "Riya Kapoor", email: "riya@example.com", pageName: "Studio North", formName: "Request a demo", createdAt: new Date().toISOString() }],
};

beforeEach(() => {
  perms.list = ["facebook.view", "facebook.edit"];
  store.integration = null;
  vi.clearAllMocks();
});

describe("Facebook menu", () => {
  it("shows only Page & connection until a Page is connected", () => {
    expect(activeFacebookLink(FACEBOOK_PATHS.ROOT)?.id).toBe("connection");
    expect(activeFacebookLink(`${FACEBOOK_PATHS.LEADS}/`)?.id).toBe("leads");
    expect(facebookGroupsFor(false).flatMap((g) => g.links.map((l) => l.id))).toEqual(["connection"]);
    expect(facebookGroupsFor(true).flatMap((g) => g.links.map((l) => l.id))).toEqual(["overview", "connection", "insights", "lead-forms", "leads", "posts"]);
  });
});

describe("Facebook connect page", () => {
  const renderConnect = () =>
    render(
      <MemoryRouter initialEntries={[FACEBOOK_PATHS.ROOT]}>
        <Routes>
          <Route path={FACEBOOK_PATHS.ROOT} element={<Facebook />} />
          <Route path={FACEBOOK_PATHS.OVERVIEW} element={<p>Overview page</p>} />
        </Routes>
      </MemoryRouter>,
    );

  it("shows the not-connected card, the guide, and Connect", () => {
    renderConnect();
    expect(screen.getByText("Facebook isn't connected to this account")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "How connecting works" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /connect facebook/i })).toBeEnabled();
  });

  it("tells people without edit access to ask an admin", () => {
    perms.list = ["facebook.view"];
    renderConnect();
    expect(screen.getByText(/ask an admin/i)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /connect facebook/i })).not.toBeInTheDocument();
  });

  it("explains a blocked pop-up", async () => {
    meta.connect.mockResolvedValue({ doc: { signupUrl: "https://facebook.com/dialog" } });
    const open = vi.spyOn(window, "open").mockReturnValue(null);
    renderConnect();
    await userEvent.click(screen.getByRole("button", { name: /connect facebook/i }));
    expect(open).toHaveBeenCalledWith("https://facebook.com/dialog", "meta-login", expect.any(String));
    expect(toastError).toHaveBeenCalledWith(expect.stringMatching(/allow pop-ups/i));
    expect(screen.getByRole("button", { name: /connect facebook/i })).toBeEnabled();
    open.mockRestore();
  });

  it("opens Overview when Meta's window closes connected", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const popup = { closed: false };
    const open = vi.spyOn(window, "open").mockReturnValue(popup as Window);
    meta.connect.mockResolvedValue({ doc: { signupUrl: "https://facebook.com/dialog" } });
    getIntegration.mockResolvedValue({ connected: true });
    renderConnect();
    await userEvent.click(screen.getByRole("button", { name: /connect facebook/i }));
    expect(screen.getByRole("button", { name: /waiting for facebook/i })).toBeDisabled();
    popup.closed = true;
    await act(async () => {
      vi.advanceTimersByTime(900);
    });
    await waitFor(() => expect(screen.getByText("Overview page")).toBeInTheDocument());
    expect(getIntegration).toHaveBeenCalledWith("facebook", "acc1");
    expect(toastSuccess).toHaveBeenCalledWith("Facebook connected");
    open.mockRestore();
    vi.useRealTimers();
  });

  it("says why when Meta reports an error", async () => {
    renderConnect();
    act(() => {
      window.dispatchEvent(new MessageEvent("message", { origin: window.location.origin, data: { type: "META_OAUTH_ERROR", message: "missing_code" } }));
    });
    expect(toastError).toHaveBeenCalledWith(expect.stringMatching(/closed before it finished/i));
  });
});

describe("Facebook route guard", () => {
  const renderGuard = (path: string) =>
    render(
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path={FACEBOOK_PATHS.ROOT} element={<MetaRouteGuard />}>
            <Route index element={<p>Connect page</p>} />
            <Route path="overview" element={<p>Overview page</p>} />
          </Route>
        </Routes>
      </MemoryRouter>,
    );

  it("waits for this workspace's answer before choosing a page", async () => {
    store.integration = { provider: "whatsapp", connected: true };
    let answer: (v: unknown) => void = () => undefined;
    getIntegration.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    renderGuard(FACEBOOK_PATHS.OVERVIEW);
    expect(screen.queryByText("Connect page")).not.toBeInTheDocument();
    expect(screen.queryByText("Overview page")).not.toBeInTheDocument();
    store.integration = connected();
    await act(async () => answer({ connected: true }));
    expect(screen.getByText("Overview page")).toBeInTheDocument();
  });

  it("sends a workspace without Facebook to the connect page", async () => {
    getIntegration.mockResolvedValue({ connected: false });
    store.integration = { provider: "facebook", connected: false };
    renderGuard(FACEBOOK_PATHS.OVERVIEW);
    expect(await screen.findByText("Connect page")).toBeInTheDocument();
  });
});

describe("Facebook overview (Figma Meta Overview)", () => {
  const renderOverview = () =>
    render(
      <MemoryRouter>
        <FacebookOverviewPage />
      </MemoryRouter>,
    );

  it("shows connected pages, leads with change, active forms, and the lists", async () => {
    store.integration = connected();
    fetchOverview.mockResolvedValue(OVERVIEW);
    renderOverview();
    expect(await screen.findAllByText("134")).toHaveLength(2);
    expect(fetchOverview).toHaveBeenCalledWith("acc1", 30);
    expect(screen.getByText("4.7%")).toBeInTheDocument();
    expect(screen.getByText("of 8 on Studio North")).toBeInTheDocument();
    const pages = screen.getByRole("region", { name: "Connected pages" });
    expect(within(pages).getByText("Kyra Partners")).toBeInTheDocument();
    expect(within(pages).getByText("Not receiving leads")).toBeInTheDocument();
    expect(within(screen.getByRole("region", { name: "Lead forms" })).getByText("Request a demo")).toBeInTheDocument();
    expect(within(screen.getByRole("region", { name: "Newest leads" })).getByText("Riya Kapoor")).toBeInTheDocument();
    expect(screen.getByText(/isn't sending new leads to Kyra/)).toBeInTheDocument();
  });

  it("reloads for another period", async () => {
    store.integration = connected();
    fetchOverview.mockResolvedValue(OVERVIEW);
    renderOverview();
    await screen.findAllByText("134");
    await userEvent.click(screen.getByRole("radio", { name: "7 days" }));
    await waitFor(() => expect(fetchOverview).toHaveBeenLastCalledWith("acc1", 7));
  });

  it("shows the error with Try again", async () => {
    store.integration = connected();
    fetchOverview.mockRejectedValueOnce(new Error("The Facebook overview couldn't be loaded.")).mockResolvedValue(OVERVIEW);
    renderOverview();
    expect(await screen.findByRole("alert")).toHaveTextContent("couldn't be loaded");
    await userEvent.click(screen.getByRole("button", { name: /try again/i }));
    expect(await screen.findAllByText("134")).toHaveLength(2);
  });

  it("keeps the page when Meta won't share the forms", async () => {
    store.integration = connected();
    fetchOverview.mockResolvedValue({ ...OVERVIEW, forms: { ...OVERVIEW.forms, items: [], total: 0, active: 0, warning: "Facebook did not grant lead form permissions." } });
    renderOverview();
    expect(await screen.findByText("Facebook did not grant lead form permissions.")).toBeInTheDocument();
    expect(screen.getByText("Facebook didn't share the forms")).toBeInTheDocument();
    expect(screen.getAllByText("134")).toHaveLength(2);
  });
});

describe("Facebook Page & connection", () => {
  const renderConnection = () =>
    render(
      <MemoryRouter>
        <FacebookConnectionPage />
      </MemoryRouter>,
    );

  it("lists the Pages and switches the one being viewed", async () => {
    store.integration = connected();
    meta.setActivePage.mockResolvedValue({});
    getIntegration.mockResolvedValue({ connected: true });
    renderConnection();
    const list = screen.getByRole("region", { name: "Connected pages (2)" });
    expect(within(list).getByText("Viewing")).toBeInTheDocument();
    await userEvent.click(within(list).getByRole("button", { name: "View this Page" }));
    expect(meta.setActivePage).toHaveBeenCalledWith("acc1", "p2");
    await waitFor(() => expect(toastSuccess).toHaveBeenCalledWith("Showing Kyra Partners"));
  });

  it("asks before disconnecting, then disconnects", async () => {
    store.integration = connected();
    meta.disconnect.mockResolvedValue({});
    getIntegration.mockResolvedValue({ connected: false });
    renderConnection();
    await userEvent.click(screen.getByRole("button", { name: "Disconnect" }));
    const dialog = await screen.findByRole("dialog", { name: "Disconnect Facebook?" });
    expect(dialog).toHaveTextContent("all 2 Pages");
    await userEvent.click(within(dialog).getByRole("button", { name: "Disconnect" }));
    expect(meta.disconnect).toHaveBeenCalledWith({ accountId: "acc1", integrationId: "int1" });
    await waitFor(() => expect(toastSuccess).toHaveBeenCalledWith("Facebook disconnected"));
  });

  it("hides switching and Disconnect from people who can only view", () => {
    perms.list = ["facebook.view"];
    store.integration = connected();
    renderConnection();
    expect(screen.queryByRole("button", { name: "View this Page" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Disconnect" })).not.toBeInTheDocument();
  });
});
