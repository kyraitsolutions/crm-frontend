import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { inQuietHours, planAlerts, usePopups, eventKeyOf } from "../alerts/notification-alerts";
import { getTone, getVolume, playTone, setTone, setVolume } from "../alerts/notification-sound";
import { NotificationPopups } from "../components/NotificationPopups";
import type { TNotification } from "../types/notification.type";
import type { UserNotificationSettings } from "../types/notification-settings.type";

const settings = (quiet: Partial<UserNotificationSettings["quietHours"]> = {}): UserNotificationSettings => ({
  organizationId: "o",
  userId: "u1",
  inAppEnabled: true,
  emailEnabled: true,
  emailMode: "instant",
  quietHours: { enabled: true, start: "22:00", end: "08:00", timezone: "UTC", ...quiet },
  timezone: "UTC",
});

const lead = (overrides: Partial<TNotification> & Record<string, unknown> = {}) =>
  ({
    id: "n1",
    organizationId: "o",
    type: "new_lead",
    eventKey: "lead.created",
    title: "New lead: Priya",
    description: "From the website form",
    isRead: false,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    ...overrides,
  }) as TNotification;

describe("alert rules", () => {
  it("knows legacy notifications by type", () => {
    expect(eventKeyOf({ type: "message" })).toBe("conversation.message_received");
    expect(eventKeyOf({ eventKey: "lead.assigned", type: "new_lead" })).toBe("lead.assigned");
  });

  it("handles quiet hours across midnight", () => {
    const at = (hhmm: string) => new Date(`2026-12-08T${hhmm}:00Z`);
    expect(inQuietHours(settings(), at("23:30"))).toBe(true);
    expect(inQuietHours(settings(), at("07:59"))).toBe(true);
    expect(inQuietHours(settings(), at("08:00"))).toBe(false);
    expect(inQuietHours(settings({ start: "13:00", end: "14:00" }), at("13:30"))).toBe(true);
    expect(inQuietHours(settings({ enabled: false }), at("23:30"))).toBe(false);
  });

  it("follows the user's choices, defaults, tab visibility and quiet hours", () => {
    const base = { userId: "u1", settings: null, tabHidden: false, now: new Date("2026-12-08T12:00:00Z") };
    // Defaults: new lead pops up and plays a sound; a bounce doesn't.
    expect(planAlerts(lead(), { ...base, enabled: {} })).toEqual({ show: true, popup: true, sound: true, browser: false });
    expect(planAlerts(lead({ eventKey: "email.bounced" }), { ...base, enabled: {} }).popup).toBe(false);
    // Saved choice wins.
    expect(planAlerts(lead(), { ...base, enabled: { "lead.created:sound": false } }).sound).toBe(false);
    // Hidden tab: browser notification instead of the pop-up.
    expect(planAlerts(lead(), { ...base, enabled: {}, tabHidden: true })).toMatchObject({ popup: false, browser: true });
    // Quiet hours: shown in the list, no alerts; critical still alerts.
    const night = { ...base, enabled: {}, settings: settings(), now: new Date("2026-12-08T23:00:00Z") };
    expect(planAlerts(lead(), night)).toEqual({ show: true, popup: false, sound: false, browser: false });
    expect(planAlerts(lead({ priority: "critical" }), night).sound).toBe(true);
    // Meant for someone else: not shown at all.
    expect(planAlerts(lead({ recipientId: "u2" }), { ...base, enabled: {} }).show).toBe(false);
  });
});

describe("tones", () => {
  beforeEach(() => localStorage.clear());

  it("remembers tone and volume on this device", () => {
    expect(getTone()).toBe("chime");
    expect(getVolume()).toBe(0.6);
    setTone("bell");
    setVolume(2);
    expect(getTone()).toBe("bell");
    expect(getVolume()).toBe(1);
  });

  it("never throws when audio isn't available", () => {
    expect(() => playTone("chime", { force: true })).not.toThrow();
    expect(() => playTone("none")).not.toThrow();
  });
});

describe("pop-ups", () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    usePopups.setState({ popups: [] });
  });

  const renderPopups = () => render(<MemoryRouter><NotificationPopups /></MemoryRouter>);

  it("shows up to three and counts the rest", () => {
    for (let index = 1; index <= 5; index++) usePopups.getState().push(lead({ id: `n${index}`, title: `Lead ${index}` }));
    renderPopups();
    expect(screen.getAllByRole("status")).toHaveLength(3);
    expect(screen.getByText("Lead 5")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /\+2 more notifications/ })).toBeInTheDocument();
  });

  it("closes by itself after 6 s, but not a critical one", () => {
    usePopups.getState().push(lead({ id: "a", title: "Normal" }));
    usePopups.getState().push(lead({ id: "b", title: "Critical", priority: "critical" } as never));
    renderPopups();
    act(() => {
      vi.advanceTimersByTime(6100);
    });
    expect(screen.queryByText("Normal")).not.toBeInTheDocument();
    expect(screen.getByText("Critical")).toBeInTheDocument();
    vi.useRealTimers();
  });

  it("can be dismissed", async () => {
    vi.useRealTimers();
    const user = userEvent.setup();
    usePopups.getState().push(lead());
    renderPopups();
    await user.click(screen.getByRole("button", { name: "Dismiss notification" }));
    expect(screen.queryByText("New lead: Priya")).not.toBeInTheDocument();
  });
});
