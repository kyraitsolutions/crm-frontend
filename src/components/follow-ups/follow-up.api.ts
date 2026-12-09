import { create } from "zustand";

import { ApiService } from "@/services";

/**
 * Follow-ups: dated reminders on a lead or a chat. A lead and its chats (same phone or
 * email) share them, so one set in the inbox also shows on the lead. The backend sends a
 * "Follow-up due" notification to the assignee when the time comes.
 */

export type TFollowUpTarget = { type: "lead" | "conversation"; id: string };

export type TFollowUp = {
  id: string;
  title: string;
  dueAt: string | null;
  done: boolean;
  completedAt: string | null;
  assignee: { id: string; name: string } | null;
  entityType: "lead" | "conversation";
  entityId: string;
  /** Set on the linked lead / chat rather than this record. */
  linked: boolean;
  createdAt: string | null;
};

const base = (accountId: string, t: TFollowUpTarget) =>
  t.type === "lead" ? `/account/${accountId}/lead/${t.id}/follow-ups` : `/account/${accountId}/inbox/conversations/${t.id}/follow-ups`;

class FollowUpApi extends ApiService {
  async list(accountId: string, target: TFollowUpTarget): Promise<TFollowUp[]> {
    const res = await this.get(base(accountId, target));
    return ((res.data as { docs?: TFollowUp[] })?.docs ?? []) as TFollowUp[];
  }

  async create(accountId: string, target: TFollowUpTarget, body: { title: string; dueAt: string; assigneeId?: string | null }): Promise<TFollowUp> {
    const res = await this.post(base(accountId, target), body);
    return res.data?.doc as TFollowUp;
  }

  async update(accountId: string, id: string, body: { done?: boolean; dueAt?: string; title?: string }): Promise<TFollowUp> {
    const res = await this.patch(`/account/${accountId}/follow-ups/${id}`, body);
    return res.data?.doc as TFollowUp;
  }

  async remove(accountId: string, id: string) {
    await this.delete(`/account/${accountId}/follow-ups/${id}`);
  }
}

export const followUpApi = new FollowUpApi();

const keyOf = (t: TFollowUpTarget) => `${t.type}:${t.id}`;

type TEntry = { items: TFollowUp[]; loading: boolean; error: string | null; loaded: boolean };
type TStore = {
  entries: Record<string, TEntry>;
  load: (accountId: string, target: TFollowUpTarget, force?: boolean) => Promise<void>;
  add: (accountId: string, target: TFollowUpTarget, body: { title: string; dueAt: string }) => Promise<TFollowUp>;
  setDone: (accountId: string, target: TFollowUpTarget, id: string, done: boolean) => Promise<void>;
  remove: (accountId: string, target: TFollowUpTarget, id: string) => Promise<void>;
  /** Something changed on the server (socket): reload what is on screen. */
  reloadAll: (accountId: string) => void;
};

const inflight = new Map<string, Promise<void>>();
const EMPTY: TEntry = { items: [], loading: false, error: null, loaded: false };

const sortItems = (items: TFollowUp[]) =>
  [...items].sort((a, b) => {
    if (a.done !== b.done) return a.done ? 1 : -1;
    const t = (v: string | null) => (v ? new Date(v).getTime() : Infinity);
    return a.done ? t(b.completedAt) - t(a.completedAt) : t(a.dueAt) - t(b.dueAt);
  });

/** One shared copy per lead / chat, so the header chip and the profile agree. */
export const useFollowUpStore = create<TStore>((set, get) => {
  const patch = (key: string, next: Partial<TEntry>) => set((s) => ({ entries: { ...s.entries, [key]: { ...(s.entries[key] ?? EMPTY), ...next } } }));

  return {
    entries: {},

    load: async (accountId, target, force) => {
      const key = keyOf(target);
      if (!accountId || !target.id) return;
      if (!force && (inflight.has(key) || get().entries[key]?.loaded)) return inflight.get(key);
      patch(key, { loading: true, error: null });
      const run = followUpApi
        .list(accountId, target)
        .then((items) => patch(key, { items: sortItems(items), loaded: true }))
        .catch((err) => patch(key, { error: (err as { message?: string })?.message || "Couldn't load follow-ups", loaded: true }))
        .finally(() => {
          patch(key, { loading: false });
          inflight.delete(key);
        });
      inflight.set(key, run);
      return run;
    },

    add: async (accountId, target, body) => {
      const doc = await followUpApi.create(accountId, target, body);
      const key = keyOf(target);
      patch(key, { items: sortItems([...(get().entries[key]?.items ?? []).filter((x) => x.id !== doc.id), doc]) });
      return doc;
    },

    setDone: async (accountId, target, id, done) => {
      const key = keyOf(target);
      const before = get().entries[key]?.items ?? [];
      patch(key, { items: sortItems(before.map((x) => (x.id === id ? { ...x, done, completedAt: done ? new Date().toISOString() : null } : x))) });
      try {
        await followUpApi.update(accountId, id, { done });
      } catch (err) {
        patch(key, { items: before });
        throw err;
      }
    },

    remove: async (accountId, target, id) => {
      const key = keyOf(target);
      const before = get().entries[key]?.items ?? [];
      patch(key, { items: before.filter((x) => x.id !== id) });
      try {
        await followUpApi.remove(accountId, id);
      } catch (err) {
        patch(key, { items: before });
        throw err;
      }
    },

    reloadAll: (accountId) => {
      for (const key of Object.keys(get().entries)) {
        const [type, id] = key.split(":") as ["lead" | "conversation", string];
        void get().load(accountId, { type, id }, true);
      }
    },
  };
});

export const followUpEntry = (target: TFollowUpTarget) => (s: TStore) => s.entries[keyOf(target)] ?? EMPTY;

/** "Overdue · 2h", "Today 15:30", "Tomorrow 10:00", "Wed 10 Dec, 10:00". */
export function dueLabel(value: string | Date | null | undefined, now = new Date()) {
  if (!value) return { text: "No date", tone: "muted" as const };
  const at = new Date(value);
  const time = at.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
  const day = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diffDays = Math.round((day(at) - day(now)) / 86_400_000);
  if (at.getTime() < now.getTime()) {
    const mins = Math.round((now.getTime() - at.getTime()) / 60_000);
    const ago = mins < 60 ? `${Math.max(1, mins)}m` : mins < 1440 ? `${Math.floor(mins / 60)}h` : `${Math.floor(mins / 1440)}d`;
    return { text: `Overdue · ${ago}`, tone: "danger" as const };
  }
  if (diffDays === 0) return { text: `Today ${time}`, tone: "warning" as const };
  if (diffDays === 1) return { text: `Tomorrow ${time}`, tone: "normal" as const };
  const date = at.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short", ...(at.getFullYear() !== now.getFullYear() && { year: "numeric" }) });
  return { text: `${date}, ${time}`, tone: "normal" as const };
}

/** Quick choices in the picker. */
export function quickTimes(now = new Date()) {
  const at = (days: number, hour: number) => {
    const d = new Date(now);
    d.setDate(d.getDate() + days);
    d.setHours(hour, 0, 0, 0);
    return d;
  };
  const nextMonday = (() => {
    const d = at(((8 - now.getDay()) % 7) || 7, 10);
    return d;
  })();
  return [
    { label: "In 1 hour", at: new Date(now.getTime() + 3600_000) },
    { label: "In 3 hours", at: new Date(now.getTime() + 3 * 3600_000) },
    { label: "Tomorrow 10 AM", at: at(1, 10) },
    { label: "In 3 days", at: at(3, 10) },
    { label: "Next Monday", at: nextMonday },
  ];
}
