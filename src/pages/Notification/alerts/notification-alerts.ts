import { create } from "zustand";

import type { TNotification } from "../types/notification.type";
import type {
  EventChannelPreference,
  NotificationChannel,
  UserNotificationSettings,
} from "../types/notification-settings.type";
import { notificationSettingsService } from "../services/notification-settings.service";

// What happens in this browser when a notification arrives: pop-up card, sound and/or a
// browser (OS) notification. Decided from the user's own preferences (Settings →
// Notifications), quiet hours, and whether the tab is visible.

/** Same list as the backend's defaults, used until the user's preferences have loaded. */
const ALERT_BY_DEFAULT = new Set([
  "lead.created",
  "lead.assigned",
  "conversation.message_received",
  "conversation.intervention_requested",
  "conversation.mentioned",
  "conversation.unanswered_sla",
  "chatbot.handoff",
  "system.whatsapp_disconnected",
]);

/** Rows from before event keys existed. */
const LEGACY_EVENT: Record<string, string> = {
  new_lead: "lead.created",
  message: "conversation.message_received",
  communication: "conversation.message_received",
  chatbot: "chatbot.handoff",
  system_alert: "system.integration_error",
};

export const eventKeyOf = (notification: Partial<TNotification>) =>
  String(notification.eventKey || LEGACY_EVENT[String(notification.type || "")] || "");

type PrefsState = {
  loaded: boolean;
  loading: boolean;
  /** `${eventKey}:${channel}` → enabled */
  enabled: Record<string, boolean>;
  settings: UserNotificationSettings | null;
  load: (force?: boolean) => Promise<void>;
  apply: (preferences: EventChannelPreference[], settings?: UserNotificationSettings | null) => void;
};

const toMap = (preferences: EventChannelPreference[]) =>
  Object.fromEntries(preferences.map((pref) => [`${pref.eventKey}:${pref.channel}`, pref.enabled]));

export const useNotificationPrefs = create<PrefsState>((set, get) => ({
  loaded: false,
  loading: false,
  enabled: {},
  settings: null,
  load: async (force = false) => {
    if (get().loading || (get().loaded && !force)) return;
    set({ loading: true });
    try {
      const [preferences, settings] = await Promise.all([
        notificationSettingsService.getPreferences(),
        notificationSettingsService.getSettings().catch(() => null),
      ]);
      set({ enabled: toMap(preferences), settings, loaded: true });
    } catch {
      // Keep the defaults; try again on the next notification.
    } finally {
      set({ loading: false });
    }
  },
  apply: (preferences, settings) =>
    set((state) => ({
      enabled: { ...state.enabled, ...toMap(preferences) },
      settings: settings === undefined ? state.settings : settings,
      loaded: true,
    })),
}));

/** "HH:mm" now in a time zone (falls back to the device's zone). */
function clockIn(timeZone: string | undefined, now: Date) {
  try {
    return new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone }).format(now);
  } catch {
    return new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(now);
  }
}

/** Quiet hours may cross midnight (22:00 → 08:00). */
export function inQuietHours(settings: UserNotificationSettings | null | undefined, now = new Date()) {
  const quiet = settings?.quietHours;
  if (!quiet?.enabled || !quiet.start || !quiet.end || quiet.start === quiet.end) return false;
  const time = clockIn(quiet.timezone || settings?.timezone, now);
  return quiet.start < quiet.end ? time >= quiet.start && time < quiet.end : time >= quiet.start || time < quiet.end;
}

export type AlertPlan = { show: boolean; popup: boolean; sound: boolean; browser: boolean };

export function planAlerts(
  notification: Partial<TNotification> & { recipientId?: string | null; priority?: string | null },
  {
    userId,
    enabled,
    settings,
    tabHidden,
    now = new Date(),
  }: {
    userId?: string | null;
    enabled: Record<string, boolean>;
    settings: UserNotificationSettings | null;
    tabHidden: boolean;
    now?: Date;
  },
): AlertPlan {
  // Meant for someone else: not shown here at all.
  if (notification.recipientId && userId && String(notification.recipientId) !== String(userId)) {
    return { show: false, popup: false, sound: false, browser: false };
  }
  const eventKey = eventKeyOf(notification);
  const critical = notification.priority === "critical";
  if (!critical && inQuietHours(settings, now)) return { show: true, popup: false, sound: false, browser: false };

  const on = (channel: NotificationChannel) => {
    const saved = enabled[`${eventKey}:${channel}`];
    return typeof saved === "boolean" ? saved : critical || ALERT_BY_DEFAULT.has(eventKey);
  };
  return {
    show: true,
    // When the tab is hidden the OS notification replaces the in-page pop-up.
    popup: on("popup") && !tabHidden,
    sound: on("sound"),
    browser: on("browser") && tabHidden,
  };
}

// ---------- Pop-up stack ----------

export type Popup = { id: string; notification: TNotification };

type PopupState = {
  popups: Popup[];
  push: (notification: TNotification) => void;
  dismiss: (id: string) => void;
  clear: () => void;
};

/** At most this many cards show; the rest are counted as "+N more". */
export const MAX_VISIBLE_POPUPS = 3;
const MAX_QUEUED = 50;

export const usePopups = create<PopupState>((set) => ({
  popups: [],
  push: (notification) =>
    set((state) => {
      const id = String((notification as any).id || (notification as any)._id || Date.now());
      const rest = state.popups.filter((popup) => popup.id !== id);
      return { popups: [{ id, notification }, ...rest].slice(0, MAX_QUEUED) };
    }),
  dismiss: (id) => set((state) => ({ popups: state.popups.filter((popup) => popup.id !== id) })),
  clear: () => set({ popups: [] }),
}));
