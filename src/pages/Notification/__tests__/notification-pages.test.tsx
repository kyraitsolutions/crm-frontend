import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({
  getPage: vi.fn(),
  getCatalog: vi.fn(),
  getPreferences: vi.fn(),
  getSettings: vi.fn(),
  updatePreferences: vi.fn(),
  updateSettings: vi.fn(),
  muteEntity: vi.fn(),
  sendTest: vi.fn(),
}));
vi.mock("../services/notification.service", () => ({
  NotificationService: class {
    getPage = api.getPage;
    getNotifications = vi.fn();
    markAsRead = vi.fn().mockResolvedValue({});
    markAllAsRead = vi.fn().mockResolvedValue({});
  },
}));
vi.mock("../services/notification-settings.service", () => ({
  notificationSettingsService: api,
}));
vi.mock("../components/TeamAlertsSection", () => ({ TeamAlertsSection: () => <p>team alerts body</p> }));
vi.mock("notistack", async (importOriginal) => ({
  ...(await importOriginal<typeof import("notistack")>()),
  enqueueSnackbar: () => undefined,
}));

import { useAuthStore } from "@/stores";
import { NotificationsPage } from "../NotificationsPage";
import NotificationSettingPage from "../NotificationSettingPage";
import type { TNotification } from "../types/notification.type";

const note = (id: string, overrides: Partial<TNotification> = {}): TNotification => ({
  id,
  organizationId: "org1",
  type: "new_lead",
  eventKey: "lead.created",
  title: `Lead ${id}`,
  description: "",
  isRead: false,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
  ...overrides,
});

const page = (docs: TNotification[], extra: Record<string, unknown> = {}) => ({
  docs,
  total: docs.length,
  page: 1,
  hasMore: false,
  unreadCount: 2,
  unreadByModule: { leads: 2 },
  ...extra,
});

function Where() {
  const location = useLocation();
  return <output data-testid="where">{location.search}</output>;
}

beforeEach(() => {
  vi.clearAllMocks();
  useAuthStore.setState({ user: { id: "u1", organization: { id: "org1" } }, accountId: "acc1" } as never);
});

describe("Notifications page", () => {
  const renderPage = (path = "/dashboard/notifications") =>
    render(
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/dashboard/notifications" element={<><NotificationsPage /><Where /></>} />
        </Routes>
      </MemoryRouter>,
    );

  it("loads the first page with unread counts per category", async () => {
    api.getPage.mockResolvedValue(page([note("1"), note("2")]));
    renderPage();
    expect(await screen.findByText("Lead 1")).toBeInTheDocument();
    expect(api.getPage).toHaveBeenCalledWith("org1", expect.objectContaining({ page: 1, limit: 20 }));
    const nav = screen.getByRole("navigation", { name: "Notification categories" });
    expect(within(nav).getByRole("link", { name: "Leads 2" })).toHaveAttribute("href", "/dashboard/notifications?category=leads");
    expect(within(nav).getByRole("link", { name: /^All/ })).toHaveAttribute("aria-current", "page");
  });

  it("filters by category and search, kept in the URL", async () => {
    const user = userEvent.setup();
    api.getPage.mockResolvedValue(page([note("1")]));
    renderPage();
    await screen.findByText("Lead 1");
    const nav = screen.getByRole("navigation", { name: "Notification categories" });
    await user.click(within(nav).getByRole("link", { name: /^Chats/ }));
    expect(screen.getByTestId("where")).toHaveTextContent("category=conversations");
    expect(api.getPage).toHaveBeenLastCalledWith("org1", expect.objectContaining({ module: "conversations" }));

    await user.type(screen.getByRole("searchbox", { name: "Search notifications" }), "priya");
    await vi.waitFor(() => expect(api.getPage).toHaveBeenLastCalledWith("org1", expect.objectContaining({ q: "priya" })));
  });

  it("restores the view from the URL and loads more", async () => {
    const user = userEvent.setup();
    api.getPage.mockResolvedValueOnce(page([note("1")], { hasMore: true, total: 2 }));
    api.getPage.mockResolvedValueOnce(page([note("2")], { page: 2, total: 2 }));
    renderPage("/dashboard/notifications?category=unread");
    expect(await screen.findByText("Lead 1")).toBeInTheDocument();
    expect(api.getPage).toHaveBeenCalledWith("org1", expect.objectContaining({ unread: true }));
    await user.click(screen.getByRole("button", { name: "Load more" }));
    expect(await screen.findByText("Lead 2")).toBeInTheDocument();
    expect(screen.getByText("Lead 1")).toBeInTheDocument();
  });

  it("shows empty and error states", async () => {
    const user = userEvent.setup();
    api.getPage.mockRejectedValueOnce(new Error("down"));
    const view = renderPage();
    expect(await screen.findByText("Couldn't load notifications")).toBeInTheDocument();
    api.getPage.mockResolvedValue(page([], { unreadCount: 0, unreadByModule: {} }));
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("You're all caught up")).toBeInTheDocument();
    view.unmount();
  });
});

describe("Notification settings", () => {
  const catalog = {
    modules: [
      {
        module: "leads",
        label: "Leads",
        events: [
          { key: "lead.created", module: "leads", label: "New lead", description: "A lead came in.", critical: false, defaultChannels: ["in_app"], supportedSources: [], supportedFilters: ["sources"], recipientStrategy: "account", groupable: true },
        ],
      },
      {
        module: "system",
        label: "System",
        events: [
          { key: "system.whatsapp_disconnected", module: "system", label: "WhatsApp disconnected", description: "Reconnect it.", critical: true, defaultChannels: ["in_app", "email"], supportedSources: [], supportedFilters: [], recipientStrategy: "admins", groupable: false },
        ],
      },
    ],
    channels: ["in_app", "email", "popup", "sound", "browser"],
    sources: [],
  };
  const prefs = (eventKey: string, on: Record<string, boolean>) =>
    Object.entries(on).map(([channel, enabled]) => ({ organizationId: "o", userId: "u1", eventKey, channel, enabled, filters: {} }));
  const PREFS = [
    ...prefs("lead.created", { in_app: true, popup: true, sound: true, browser: true, email: false }),
    ...prefs("system.whatsapp_disconnected", { in_app: true, popup: true, sound: true, browser: true, email: true }),
  ];
  const SETTINGS = {
    organizationId: "o",
    userId: "u1",
    inAppEnabled: true,
    emailEnabled: true,
    emailMode: "instant",
    quietHours: { enabled: false, start: "22:00", end: "08:00", timezone: "Asia/Kolkata" },
    timezone: "Asia/Kolkata",
  };

  beforeEach(() => {
    api.getCatalog.mockResolvedValue(catalog);
    api.getPreferences.mockResolvedValue(PREFS);
    api.getSettings.mockResolvedValue(SETTINGS);
    api.updatePreferences.mockImplementation(async (rows) => rows.map((row: any) => ({ organizationId: "o", userId: "u1", ...row })));
    api.updateSettings.mockImplementation(async (patch) => ({ ...SETTINGS, ...patch }));
  });

  const renderSettings = () => render(<MemoryRouter><NotificationSettingPage /></MemoryRouter>);

  it("shows the event × channel grid and locks critical in-app / email", async () => {
    renderSettings();
    const table = await screen.findByRole("table");
    expect(within(table).getByRole("columnheader", { name: /Pop-up/ })).toBeInTheDocument();
    expect(within(table).getByRole("switch", { name: "New lead: Email" })).not.toBeChecked();
    expect(within(table).getByRole("switch", { name: "WhatsApp disconnected: In-app" })).toBeDisabled();
    expect(within(table).getByRole("switch", { name: "WhatsApp disconnected: Sound" })).toBeEnabled();
    expect(screen.getByRole("button", { name: /Save preferences/ })).toBeDisabled();
  });

  it("saves switches, lead sources and quiet hours together", async () => {
    const user = userEvent.setup();
    renderSettings();
    const table = await screen.findByRole("table");
    await user.click(within(table).getByRole("switch", { name: "New lead: Sound" }));
    await user.click(screen.getByRole("checkbox", { name: "Manual" }));
    await user.click(screen.getByRole("switch", { name: "Quiet hours" }));
    await user.click(screen.getByRole("button", { name: /Save preferences/ }));

    const rows = api.updatePreferences.mock.calls[0][0];
    expect(rows).toHaveLength(10);
    const leadSound = rows.find((row: any) => row.eventKey === "lead.created" && row.channel === "sound");
    expect(leadSound.enabled).toBe(false);
    const leadInApp = rows.find((row: any) => row.eventKey === "lead.created" && row.channel === "in_app");
    expect(leadInApp.filters.sources).toHaveLength(8);
    expect(leadInApp.filters.sources).not.toContain("manual");
    expect(api.updateSettings).toHaveBeenCalledWith(expect.objectContaining({ quietHours: expect.objectContaining({ enabled: true }) }));
    expect(await screen.findByRole("button", { name: /Save preferences/ })).toBeDisabled();
  });

  it("discards changes and switches to Team alerts", async () => {
    const user = userEvent.setup();
    renderSettings();
    const table = await screen.findByRole("table");
    await user.click(within(table).getByRole("switch", { name: "New lead: Email" }));
    await user.click(screen.getByRole("button", { name: "Discard" }));
    expect(within(table).getByRole("switch", { name: "New lead: Email" })).not.toBeChecked();
    await user.click(screen.getByRole("tab", { name: /Team alerts/ }));
    expect(screen.getByText("team alerts body")).toBeInTheDocument();
  });

  it("keeps the chosen tone on this device", async () => {
    const user = userEvent.setup();
    localStorage.clear();
    renderSettings();
    await screen.findByRole("table");
    await user.click(screen.getByRole("radio", { name: /Bell/ }));
    expect(localStorage.getItem("_kyra-notification-tone")).toBe("bell");
  });
});
