import { Fragment, useEffect, useMemo, useState } from "react";
import {
  AppWindow,
  Bell,
  BellRing,
  Lock,
  Mail,
  Megaphone,
  MessageCircle,
  Moon,
  MonitorSmartphone,
  Play,
  RotateCw,
  Save,
  Send,
  ShieldAlert,
  SlidersHorizontal,
  UserPlus,
  Users,
  Volume2,
  type LucideIcon,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { useAuthStore } from "@/stores";
import { ToastMessageService } from "@/services";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

import { TeamAlertsSection } from "./components/TeamAlertsSection";
import { notificationSettingsService } from "./services/notification-settings.service";
import { useNotificationPrefs } from "./alerts/notification-alerts";
import { TONES, getTone, getVolume, playTone, setTone, setVolume, type ToneId } from "./alerts/notification-sound";
import {
  CHANNEL_COLUMNS,
  type CatalogEvent,
  type EmailDigestMode,
  type EventChannelPreference,
  type NotificationCatalog,
  type NotificationChannel,
  type NotificationSource,
  type UserNotificationSettings,
} from "./types/notification-settings.type";

// Settings → Notifications (Figma "N10" · Notification settings 51:7893 desktop, 51:8008
// phone): event × channel switches, lead alerts by source, Save preferences. Added from
// the design spec: tone + volume with preview, browser permission, test notification,
// quiet hours and the email digest. "Team alerts" (owner set-up) is the second tab.

const toast = new ToastMessageService();

const CHANNEL_ICONS: Record<NotificationChannel, LucideIcon> = {
  in_app: Bell,
  popup: AppWindow,
  sound: Volume2,
  browser: MonitorSmartphone,
  email: Mail,
};

const MODULE_LOOK: Record<string, { label: string; icon: LucideIcon }> = {
  leads: { label: "Leads", icon: UserPlus },
  conversations: { label: "Chats", icon: MessageCircle },
  email: { label: "Email", icon: Mail },
  campaigns: { label: "Campaigns", icon: Megaphone },
  team: { label: "Team", icon: Users },
  system: { label: "System", icon: ShieldAlert },
};

/** Figma lists Web form and Website separately; the backend files both as website_form. */
const SOURCES: { value: NotificationSource; label: string }[] = [
  { value: "whatsapp", label: "WhatsApp" },
  { value: "website_form", label: "Website / web form" },
  { value: "chatbot", label: "Chatbot" },
  { value: "meta_ads", label: "Facebook (Meta ads)" },
  { value: "google_ads", label: "Google Ads" },
  { value: "instagram", label: "Instagram" },
  { value: "import", label: "Import" },
  { value: "api", label: "Webhook / API" },
  { value: "manual", label: "Manual" },
];
const LEAD_EVENT = "lead.created";

const key = (eventKey: string, channel: NotificationChannel) => `${eventKey}:${channel}`;

type Draft = {
  enabled: Record<string, boolean>;
  /** Empty = every source. */
  sources: NotificationSource[];
  settings: UserNotificationSettings | null;
};

function toDraft(preferences: EventChannelPreference[], settings: UserNotificationSettings | null): Draft {
  const enabled: Record<string, boolean> = {};
  let sources: NotificationSource[] = [];
  for (const pref of preferences) {
    enabled[key(pref.eventKey, pref.channel)] = pref.enabled;
    if (pref.eventKey === LEAD_EVENT && pref.filters?.sources?.length) sources = pref.filters.sources;
  }
  return { enabled, sources, settings };
}

const permissionNow = () =>
  typeof window !== "undefined" && "Notification" in window ? window.Notification.permission : ("unsupported" as const);

function Card({ icon: Icon, title, hint, children, className }: { icon: LucideIcon; title: string; hint?: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn("rounded-lg border border-gray-200 bg-white p-4 sm:p-5", className)}>
      <div className="flex items-start gap-3">
        <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-[var(--ky-primary-subtle)] text-[var(--ky-primary-text)]">
          <Icon className="size-4" />
        </span>
        <div className="min-w-0">
          <h2 className="text-[15px] font-semibold leading-6 text-gray-900">{title}</h2>
          {hint && <p className="text-xs text-gray-500">{hint}</p>}
        </div>
      </div>
      <div className="mt-4">{children}</div>
    </section>
  );
}

function MyNotifications() {
  const accountId = useAuthStore((state) => state.accountId);
  const applyPrefs = useNotificationPrefs((state) => state.apply);

  const [catalog, setCatalog] = useState<NotificationCatalog | null>(null);
  const [saved, setSaved] = useState<Draft | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [saving, setSaving] = useState(false);
  const [tone, setToneState] = useState<ToneId>(getTone);
  const [volume, setVolumeState] = useState(getVolume);
  const [permission, setPermission] = useState(permissionNow);
  const [testing, setTesting] = useState(false);

  const load = async () => {
    setStatus("loading");
    try {
      const [nextCatalog, preferences, settings] = await Promise.all([
        notificationSettingsService.getCatalog(),
        notificationSettingsService.getPreferences(),
        notificationSettingsService.getSettings(),
      ]);
      const next = toDraft(preferences, settings);
      setCatalog(nextCatalog);
      setSaved(next);
      setDraft(next);
      setStatus("ready");
    } catch {
      setStatus("error");
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const events = useMemo(() => (catalog?.modules ?? []).filter((module) => module.events.length > 0), [catalog]);
  const dirty = useMemo(() => JSON.stringify(draft) !== JSON.stringify(saved), [draft, saved]);

  if (status === "loading") {
    return (
      <div className="space-y-4" aria-label="Loading notification settings">
        {[0, 1].map((index) => (
          <div key={index} className="h-48 animate-pulse rounded-lg border border-gray-200 bg-white" />
        ))}
      </div>
    );
  }
  if (status === "error" || !draft || !saved) {
    return (
      <div className="flex flex-col items-center rounded-lg border border-gray-200 bg-white px-6 py-14 text-center">
        <p className="text-sm font-medium text-gray-900">Couldn't load your notification settings</p>
        <button type="button" onClick={() => void load()} className="mt-4 inline-flex h-8 items-center gap-2 rounded-lg border border-gray-200 px-3 text-[13px] font-medium text-gray-700 hover:bg-gray-50">
          <RotateCw className="size-4" /> Try again
        </button>
      </div>
    );
  }

  const isOn = (event: CatalogEvent, channel: NotificationChannel) =>
    (event.critical && (channel === "in_app" || channel === "email")) || Boolean(draft.enabled[key(event.key, channel)]);

  const toggle = (event: CatalogEvent, channel: NotificationChannel, value: boolean) =>
    setDraft((current) => current && { ...current, enabled: { ...current.enabled, [key(event.key, channel)]: value } });

  const toggleSource = (source: NotificationSource, value: boolean) =>
    setDraft((current) => {
      if (!current) return current;
      const all = SOURCES.map((item) => item.value);
      const selected = current.sources.length ? current.sources : all;
      const next = value ? [...new Set([...selected, source])] : selected.filter((item) => item !== source);
      // Every source ticked = no filter.
      return { ...current, sources: next.length === all.length ? [] : next };
    });

  const setSettings = (patch: Partial<UserNotificationSettings>) =>
    setDraft((current) => current && current.settings ? { ...current, settings: { ...current.settings, ...patch } } : current);

  const save = async () => {
    if (!catalog) return;
    setSaving(true);
    try {
      const rows = events.flatMap((module) =>
        module.events.flatMap((event) =>
          CHANNEL_COLUMNS.map(({ channel }) => ({
            eventKey: event.key,
            channel,
            enabled: isOn(event, channel),
            filters: event.key === LEAD_EVENT && draft.sources.length ? { sources: draft.sources } : {},
          })),
        ),
      );
      const [preferences, settings] = await Promise.all([
        notificationSettingsService.updatePreferences(rows),
        draft.settings && JSON.stringify(draft.settings) !== JSON.stringify(saved.settings)
          ? notificationSettingsService.updateSettings({
              emailMode: draft.settings.emailMode,
              quietHours: draft.settings.quietHours,
            })
          : Promise.resolve(saved.settings),
      ]);
      const next = toDraft(preferences, settings);
      setSaved(next);
      setDraft(next);
      applyPrefs(preferences, settings);
      toast.success("Notification preferences saved.");
    } catch (error: any) {
      toast.error(error?.message || "Couldn't save your preferences. Try again.");
    } finally {
      setSaving(false);
    }
  };

  const askPermission = async () => {
    if (!("Notification" in window)) return;
    const result = await window.Notification.requestPermission();
    setPermission(result);
  };

  const sendTest = async () => {
    if (!accountId) return;
    setTesting(true);
    try {
      await notificationSettingsService.sendTest(String(accountId));
      toast.success("Test sent. It should appear in a moment.");
    } catch (error: any) {
      toast.error(error?.message || "Couldn't send a test notification");
    } finally {
      setTesting(false);
    }
  };

  const sourceChecked = (source: NotificationSource) => draft.sources.length === 0 || draft.sources.includes(source);
  const quiet = draft.settings?.quietHours;

  return (
    <div className="space-y-4 pb-20">
      <Card icon={SlidersHorizontal} title="Event preferences" hint="Pick how each update reaches you. Locked switches are critical alerts that always arrive.">
        {/* Desktop / tablet: a table. Phones: one card per event. */}
        <div className="-mx-4 overflow-x-auto sm:-mx-5">
          <table className="hidden w-full min-w-[640px] border-collapse text-sm md:table">
            <thead>
              <tr className="border-b border-gray-200 text-xs text-gray-500">
                <th scope="col" className="px-5 pb-2 text-left font-medium">Event</th>
                {CHANNEL_COLUMNS.map(({ channel, label }) => {
                  const Icon = CHANNEL_ICONS[channel];
                  return (
                    <th key={channel} scope="col" className="w-24 px-2 pb-2 text-center font-medium">
                      <span className="inline-flex items-center gap-1.5">
                        <Icon className="size-3.5" aria-hidden /> {label}
                      </span>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {events.map((module) => {
                const look = MODULE_LOOK[module.module] ?? { label: module.label, icon: Bell };
                const ModuleIcon = look.icon;
                return (
                  <Fragment key={module.module}>
                    <tr>
                      <th colSpan={CHANNEL_COLUMNS.length + 1} scope="colgroup" className="bg-gray-50 px-5 py-1.5 text-left text-[11px] font-semibold uppercase tracking-wide text-gray-500">
                        <span className="inline-flex items-center gap-1.5">
                          <ModuleIcon className="size-3.5" aria-hidden /> {look.label}
                        </span>
                      </th>
                    </tr>
                    {module.events.map((event) => (
                      <tr key={event.key} className="border-b border-gray-100 last:border-b-0">
                        <th scope="row" className="px-5 py-2.5 text-left font-normal">
                          <span className="block text-[13px] font-medium text-gray-900">{event.label}</span>
                          <span className="block text-xs text-gray-500">{event.description}</span>
                        </th>
                        {CHANNEL_COLUMNS.map(({ channel, label }) => (
                          <td key={channel} className="px-2 py-2.5 text-center">
                            <ChannelSwitch event={event} channel={channel} label={label} on={isOn(event, channel)} onChange={(value) => toggle(event, channel, value)} />
                          </td>
                        ))}
                      </tr>
                    ))}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="space-y-4 md:hidden">
          {events.map((module) => (
            <div key={module.module}>
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-gray-500">{MODULE_LOOK[module.module]?.label ?? module.label}</p>
              <ul className="space-y-2">
                {module.events.map((event) => (
                  <li key={event.key} className="rounded-lg border border-gray-200 p-3">
                    <p className="text-[13px] font-medium text-gray-900">{event.label}</p>
                    <p className="text-xs text-gray-500">{event.description}</p>
                    <div className="mt-3 grid grid-cols-5 gap-1.5">
                      {CHANNEL_COLUMNS.map(({ channel, label }) => (
                        <div key={channel} className="min-w-0">
                          <p aria-hidden className="mb-1 truncate text-[11px] text-gray-500">{label}</p>
                          <ChannelSwitch event={event} channel={channel} label={label} on={isOn(event, channel)} onChange={(value) => toggle(event, channel, value)} className="h-7 w-full min-w-0 gap-1 px-1 text-xs" />
                        </div>
                      ))}
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </Card>

      <Card icon={UserPlus} title="Lead alerts by source" hint="New-lead alerts only for leads from these sources. All ticked = every source.">
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {SOURCES.map((source) => (
            <label key={source.value} className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-gray-200 px-3 py-2.5 text-[13px] text-gray-800 hover:bg-gray-50">
              <Checkbox checked={sourceChecked(source.value)} onCheckedChange={(value) => toggleSource(source.value, Boolean(value))} />
              {source.label}
            </label>
          ))}
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card icon={Volume2} title="Notification sound" hint="Saved on this device right away.">
          <ul className="space-y-1.5" role="radiogroup" aria-label="Notification sound">
            {TONES.map((item) => (
              <li key={item.id} className="flex items-center gap-2">
                <label className={cn("flex flex-1 cursor-pointer items-center gap-2.5 rounded-lg border px-3 py-2", tone === item.id ? "border-[var(--ky-brand-400)] bg-[var(--ky-primary-subtle)]" : "border-gray-200 hover:bg-gray-50")}>
                  <input
                    type="radio"
                    name="notification-tone"
                    value={item.id}
                    checked={tone === item.id}
                    onChange={() => {
                      setTone(item.id);
                      setToneState(item.id);
                      playTone(item.id, { volume, force: true });
                    }}
                    className="size-4 accent-[var(--ky-brand-500)]"
                  />
                  <span className="min-w-0">
                    <span className="block text-[13px] font-medium text-gray-900">{item.label}</span>
                    <span className="block text-xs text-gray-500">{item.hint}</span>
                  </span>
                </label>
                {item.id !== "none" && (
                  <button
                    type="button"
                    onClick={() => playTone(item.id, { volume, force: true })}
                    aria-label={`Play ${item.label}`}
                    className="grid size-9 shrink-0 place-items-center rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50 hover:text-gray-900"
                  >
                    <Play className="size-4" />
                  </button>
                )}
              </li>
            ))}
          </ul>
          <label className="mt-4 flex items-center gap-3 text-[13px] text-gray-700">
            <Volume2 className="size-4 text-gray-500" aria-hidden />
            <span className="w-14">Volume</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={volume}
              onChange={(event) => {
                const next = Number(event.target.value);
                setVolume(next);
                setVolumeState(next);
              }}
              onPointerUp={() => playTone(tone, { volume, force: true })}
              className="flex-1 accent-[var(--ky-brand-500)]"
              aria-label="Notification volume"
            />
            <span className="w-10 text-right tabular-nums text-gray-500">{Math.round(volume * 100)}%</span>
          </label>
        </Card>

        <div className="space-y-4">
          <Card icon={MonitorSmartphone} title="Browser notifications" hint="Shown by your computer when Kyra is in a background tab.">
            {permission === "granted" ? (
              <p className="text-[13px] text-green-600">✓ Allowed in this browser.</p>
            ) : permission === "denied" ? (
              <p className="text-[13px] text-gray-600">
                <span className="font-medium text-red-600">Blocked.</span> Click the lock icon next to the address, set Notifications to Allow, then reload.
              </p>
            ) : permission === "unsupported" ? (
              <p className="text-[13px] text-gray-600">This browser doesn't support notifications.</p>
            ) : (
              <button type="button" onClick={() => void askPermission()} className="inline-flex h-9 items-center gap-2 rounded-lg bg-[var(--ky-brand-solid)] px-3 text-sm font-medium text-[var(--ky-brand-on-solid)] hover:bg-[var(--ky-brand-solid-hover-light)]">
                <BellRing className="size-4" /> Allow browser notifications
              </button>
            )}
            <button
              type="button"
              onClick={() => void sendTest()}
              disabled={testing || !accountId}
              className="mt-3 inline-flex h-9 items-center gap-2 rounded-lg border border-gray-200 px-3 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-60"
            >
              <Send className="size-4" /> Send test notification
            </button>
          </Card>

          {draft.settings && quiet && (
            <Card icon={Moon} title="Quiet hours & email digest" hint="No pop-ups, sounds or browser alerts during quiet hours. Critical alerts still come through.">
              <label className="flex items-center justify-between gap-3 text-[13px] text-gray-800">
                Quiet hours
                <Switch
                  checked={quiet.enabled}
                  onCheckedChange={(value) => setSettings({ quietHours: { ...quiet, enabled: value } })}
                  aria-label="Quiet hours"
                  className="data-[state=checked]:bg-[var(--ky-brand-solid)]"
                />
              </label>
              <div className={cn("mt-3 flex flex-wrap items-center gap-2 text-[13px] text-gray-700", !quiet.enabled && "opacity-50")}>
                <span>From</span>
                <input type="time" value={quiet.start} disabled={!quiet.enabled} onChange={(event) => setSettings({ quietHours: { ...quiet, start: event.target.value } })} aria-label="Quiet hours start" className="h-9 rounded-lg border border-gray-200 bg-white px-2 text-gray-900" />
                <span>to</span>
                <input type="time" value={quiet.end} disabled={!quiet.enabled} onChange={(event) => setSettings({ quietHours: { ...quiet, end: event.target.value } })} aria-label="Quiet hours end" className="h-9 rounded-lg border border-gray-200 bg-white px-2 text-gray-900" />
                <span className="text-xs text-gray-500">({quiet.timezone})</span>
              </div>

              <fieldset className="mt-4">
                <legend className="text-[13px] text-gray-800">Email</legend>
                <div className="mt-2 flex flex-wrap gap-2">
                  {(["instant", "hourly", "daily"] as EmailDigestMode[]).map((mode) => (
                    <label key={mode} className={cn("cursor-pointer rounded-full border px-3 py-1 text-xs", draft.settings?.emailMode === mode ? "border-[var(--ky-brand-400)] bg-[var(--ky-primary-subtle)] font-medium text-[var(--ky-primary-text)]" : "border-gray-200 text-gray-600 hover:bg-gray-50")}>
                      <input type="radio" name="email-mode" value={mode} checked={draft.settings?.emailMode === mode} onChange={() => setSettings({ emailMode: mode })} className="sr-only" />
                      {mode === "instant" ? "Right away" : mode === "hourly" ? "Hourly digest" : "Daily digest"}
                    </label>
                  ))}
                </div>
              </fieldset>
            </Card>
          )}
        </div>
      </div>

      {/* Save bar (Figma "Save preferences"); sticks to the bottom while there are changes. */}
      <div className={cn("sticky bottom-0 z-10 -mx-1 flex items-center justify-end gap-2 rounded-lg border border-gray-200 bg-white/95 px-4 py-3 backdrop-blur", !dirty && "border-transparent bg-transparent")}>
        {dirty && <span className="mr-auto text-xs text-gray-500">You have unsaved changes.</span>}
        {dirty && (
          <button type="button" onClick={() => setDraft(saved)} className="h-9 rounded-lg px-3 text-sm font-medium text-gray-600 hover:bg-gray-100">
            Discard
          </button>
        )}
        <button
          type="button"
          onClick={() => void save()}
          disabled={!dirty || saving}
          className="inline-flex h-9 items-center gap-2 rounded-lg bg-[var(--ky-brand-solid)] px-4 text-sm font-semibold text-[var(--ky-brand-on-solid)] hover:bg-[var(--ky-brand-solid-hover-light)] disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Save className="size-4" /> {saving ? "Saving…" : "Save preferences"}
        </button>
      </div>
    </div>
  );
}

/**
 * Figma N10 channel toggle: a labelled pill, "On ●" in the brand tint or "○ Off" in grey,
 * so the state reads without relying on colour alone. Critical in-app / email are locked on.
 */
function ChannelSwitch({ event, channel, label, on, onChange, className }: { event: CatalogEvent; channel: NotificationChannel; label: string; on: boolean; onChange: (value: boolean) => void; className?: string }) {
  const locked = event.critical && (channel === "in_app" || channel === "email");
  const control = (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={`${event.label}: ${label}`}
      disabled={locked}
      onClick={() => onChange(!on)}
      className={cn(
        "inline-flex h-8 min-w-[64px] items-center justify-center gap-1.5 rounded-lg px-2.5 text-[13px] font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)] disabled:cursor-not-allowed",
        on
          ? "bg-[var(--ky-primary-subtle)] text-[var(--ky-primary-text)] hover:bg-[var(--ky-primary-subtle-hover)]"
          : "bg-[var(--ky-bg-surface-sunken)] text-[var(--ky-text-secondary)] ring-1 ring-inset ring-[var(--ky-border)] hover:text-[var(--ky-text)]",
        className,
      )}
    >
      {on ? (
        <>
          On
          {locked ? <Lock className="size-3" aria-hidden /> : <span aria-hidden className="size-2 rounded-full bg-[var(--ky-brand-solid)]" />}
        </>
      ) : (
        <>
          <span aria-hidden className="size-2.5 rounded-full border-[1.5px] border-current" />
          Off
        </>
      )}
    </button>
  );
  if (!locked) return control;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span className="inline-flex">{control}</span>
      </TooltipTrigger>
      <TooltipContent>Critical alert: always on</TooltipContent>
    </Tooltip>
  );
}

const TABS = [
  { id: "mine", label: "My notifications", icon: Bell },
  { id: "team", label: "Team alerts", icon: Users },
] as const;

const NotificationSettingPage = () => {
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("mine");
  return (
    <div className="space-y-4">
      <div>
        <p className="text-[11px] font-medium uppercase tracking-wider text-[var(--ky-primary-text)]">Settings</p>
        <h2 className="mt-1 text-lg font-semibold text-gray-900">Notification settings</h2>
        <p className="mt-1 text-xs text-gray-500">Choose where you receive updates and which lead sources trigger alerts.</p>
      </div>

      <div role="tablist" aria-label="Notification settings" className="flex gap-4 border-b border-gray-200">
        {TABS.map((item) => {
          const Icon = item.icon;
          const selected = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => setTab(item.id)}
              className={cn(
                "relative flex h-10 items-center gap-2 text-sm font-medium outline-none after:absolute after:inset-x-0 after:-bottom-px after:h-0.5 after:rounded-full focus-visible:text-gray-900",
                selected ? "text-gray-900 after:bg-[var(--ky-brand-500)]" : "text-gray-500 after:bg-transparent hover:text-gray-900",
              )}
            >
              <Icon className="size-4" /> {item.label}
            </button>
          );
        })}
      </div>

      {tab === "mine" ? <MyNotifications /> : <TeamAlertsSection />}
    </div>
  );
};

export default NotificationSettingPage;
