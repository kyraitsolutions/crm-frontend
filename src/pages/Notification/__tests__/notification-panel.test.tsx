import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

const muteEntity = vi.hoisted(() => vi.fn());
const toasts = vi.hoisted(() => [] as string[]);
vi.mock("notistack", async (importOriginal) => ({
  ...(await importOriginal<typeof import("notistack")>()),
  enqueueSnackbar: (message: string) => toasts.push(message),
}));
vi.mock("@/websocket/socket.hook", () => ({ useSocketEvent: () => undefined }));
vi.mock("../services/notification-settings.service", () => ({ notificationSettingsService: { muteEntity } }));

import { useAuthStore } from "@/stores";
import Notification from "../Notification";
import { useNotificationStore } from "../store/notification.store";
import { groupByDay, inferModule, notificationTime } from "../notification.utils";
import type { TNotification } from "../types/notification.type";

const NOW = new Date();
const hoursAgo = (hours: number) => new Date(NOW.getTime() - hours * 3_600_000).toISOString();
const daysAgo = (days: number) => {
  const date = new Date(NOW);
  date.setDate(date.getDate() - days);
  return date.toISOString();
};

const item = (overrides: Partial<TNotification>): TNotification => ({
  id: Math.random().toString(36).slice(2),
  organizationId: "org1",
  type: "new_lead",
  description: "",
  isRead: false,
  createdAt: NOW.toISOString(),
  updatedAt: NOW.toISOString(),
  ...overrides,
});

const LONG_TITLE = "A very long notification title ".repeat(8).trim();

const NOTIFICATIONS = [
  item({ id: "n1", title: "New lead: Priya Sharma", description: "From the website form", eventKey: "lead.created", entityId: "lead1", createdAt: hoursAgo(0) }),
  item({ id: "n2", title: LONG_TITLE, description: "Hello, is this still available?", type: "message", meta: { accountId: "acc1" }, unreadCount: 3, createdAt: hoursAgo(0) }),
  item({ id: "n3", title: "Campaign finished", description: "Diwali offer was sent", module: "campaigns", isRead: true, createdAt: daysAgo(1) }),
  item({ id: "n4", title: "Template rejected", description: "Reason: formatting", type: "system_alert", isRead: true, createdAt: daysAgo(5) }),
];

const markAsRead = vi.fn();
const markAllAsRead = vi.fn();
const fetchNotifications = vi.fn();

function Harness() {
  const [open, setOpen] = useState(true);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>bell</button>
      <Notification open={open} setOpen={setOpen} />
    </>
  );
}

const renderPanel = () =>
  render(
    <MemoryRouter initialEntries={["/dashboard"]}>
      <Routes>
        <Route path="/dashboard" element={<Harness />} />
        <Route path="/dashboard/settings/notifications" element={<p>notification settings page</p>} />
      </Routes>
    </MemoryRouter>,
  );

beforeEach(() => {
  vi.clearAllMocks();
  useAuthStore.setState({ user: { organization: { id: "org1" } } } as never);
  useNotificationStore.setState({
    notifications: NOTIFICATIONS,
    bellCount: 2,
    loadingNotifications: false,
    notificationsError: false,
    markAsRead,
    markAllAsRead,
    fetchNotifications,
  });
});

describe("notification helpers", () => {
  it("puts each notification in its tab", () => {
    expect(inferModule({ eventKey: "lead.created" })).toBe("leads");
    expect(inferModule({ eventKey: "chatbot.handoff" })).toBe("conversations");
    expect(inferModule({ eventKey: "whatsapp.quality_changed" })).toBe("system");
    expect(inferModule({ type: "chatbot" })).toBe("conversations");
    expect(inferModule({ module: "campaigns", type: "new_lead" })).toBe("campaigns");
    expect(inferModule({ type: "system_alert" })).toBe("system");
  });

  it("groups by day and reads times naturally", () => {
    const now = new Date(2026, 11, 8, 15, 0);
    const at = (d: number, h: number, m = 0) => new Date(2026, 11, d, h, m).toISOString();
    const groups = groupByDay([{ createdAt: at(8, 14) }, { createdAt: at(7, 9) }, { createdAt: at(1, 9) }], now);
    expect(groups.map((group) => group.label)).toEqual(["Today", "Earlier"]);
    expect(groups[1].items).toHaveLength(2);
    expect(notificationTime(at(8, 14, 59), now)).toBe("1 min ago");
    expect(notificationTime(at(8, 13), now)).toBe("2 h ago");
    expect(notificationTime(at(7, 16, 10), now)).toBe("Yesterday, 4:10 PM");
    expect(notificationTime(at(3, 16, 10), now)).toBe("3 Dec, 4:10 PM");
    expect(notificationTime("not a date", now)).toBe("");
  });
});

describe("bell panel", () => {
  it("opens as a dialog outside the page layout, grouped by day", () => {
    const { container } = renderPanel();
    const dialog = screen.getByRole("dialog", { name: "Notifications" });
    // Portaled to <body>: page containers can't clip it or stack above it.
    expect(container.contains(dialog)).toBe(false);
    expect(screen.getByText("2 unread")).toBeInTheDocument();
    expect(dialog).toHaveFocus();
    expect(within(dialog).getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual(["Today", "Earlier"]);
    // A grouped chat shows its count beside the time, not over the title.
    expect(within(dialog).getByText("3 new")).toBeInTheDocument();
    expect(within(dialog).getByText(LONG_TITLE)).toHaveClass("line-clamp-2");
  });

  it("filters by tab and by unread", async () => {
    const user = userEvent.setup();
    renderPanel();
    const tabs = screen.getByRole("tablist", { name: "Filter notifications" });
    await user.click(within(tabs).getByRole("tab", { name: /Campaigns/ }));
    expect(screen.getByText("Campaign finished")).toBeInTheDocument();
    expect(screen.queryByText("New lead: Priya Sharma")).not.toBeInTheDocument();

    await user.click(within(tabs).getByRole("tab", { name: /All/ }));
    await user.click(screen.getByRole("switch", { name: "Show unread only" }));
    expect(screen.getByText("New lead: Priya Sharma")).toBeInTheDocument();
    expect(screen.queryByText("Campaign finished")).not.toBeInTheDocument();

    await user.click(within(tabs).getByRole("tab", { name: /System/ }));
    expect(screen.getByText("Nothing matches this filter.")).toBeInTheDocument();

    await user.click(screen.getByRole("switch", { name: "Show unread only" }));
    expect(screen.getByText("You're all caught up in this view.")).toBeInTheDocument();
  });

  it("shows unread counts on the tabs", () => {
    renderPanel();
    const tabs = screen.getByRole("tablist", { name: "Filter notifications" });
    expect(within(tabs).getByRole("tab", { name: "All 2" })).toHaveAttribute("aria-selected", "true");
    expect(within(tabs).getByRole("tab", { name: "Leads 1" })).toBeInTheDocument();
    expect(within(tabs).getByRole("tab", { name: "Campaigns" })).toBeInTheDocument();
  });

  it("marks all as read and disables the button when nothing is unread", async () => {
    const user = userEvent.setup();
    renderPanel();
    await user.click(screen.getByRole("button", { name: "Mark all read" }));
    expect(markAllAsRead).toHaveBeenCalledTimes(1);

    useNotificationStore.setState({ bellCount: 0 });
    expect(await screen.findByRole("button", { name: "Mark all read" })).toBeDisabled();
  });

  it("marks one as read or mutes it from its menu", async () => {
    const user = userEvent.setup();
    muteEntity.mockResolvedValue({});
    renderPanel();
    const [firstMenu] = screen.getAllByRole("button", { name: "Notification actions" });
    await user.click(firstMenu);
    await user.click(await screen.findByRole("menuitem", { name: "Mark as read" }));
    expect(markAsRead).toHaveBeenCalledWith("n1");

    await user.click(screen.getAllByRole("button", { name: "Notification actions" })[0]);
    await user.click(await screen.findByRole("menuitem", { name: "Mute for 24 hours" }));
    expect(muteEntity).toHaveBeenCalledWith(expect.objectContaining({ entityType: "lead", entityId: "lead1" }));
    expect(toasts).toContain("Muted for 24 hours");
  });

  it("opens settings and closes the panel", async () => {
    const user = userEvent.setup();
    renderPanel();
    await user.click(screen.getByRole("button", { name: "Notification settings" }));
    expect(await screen.findByText("notification settings page")).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("closes with the close button and Escape", async () => {
    const user = userEvent.setup();
    renderPanel();
    await user.click(screen.getByRole("button", { name: "Close notifications" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "bell" }));
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("shows loading, empty and error states", async () => {
    const user = userEvent.setup();
    useNotificationStore.setState({ notifications: [], loadingNotifications: true });
    const view = renderPanel();
    expect(screen.getByRole("list", { name: "Loading notifications" })).toBeInTheDocument();
    view.unmount();

    useNotificationStore.setState({ notifications: [], loadingNotifications: false });
    const empty = renderPanel();
    expect(screen.getByText("You're all caught up")).toBeInTheDocument();
    expect(screen.getByText("New updates will appear here.")).toBeInTheDocument();
    empty.unmount();

    useNotificationStore.setState({ notifications: [], notificationsError: true });
    renderPanel();
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(fetchNotifications).toHaveBeenCalledWith("org1");
  });
});
