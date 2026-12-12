import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it } from "vitest";

import { inboxApi } from "@/pages/LiveChat/services/inbox.service";
import { liveWindow, windowCountdown, windowUrgency } from "@/pages/LiveChat/inbox/inbox.utils";
import { server } from "@/test/msw/server";

import { dueLabel, quickTimes, useFollowUpStore } from "../follow-up.api";

const ok = (result: unknown) => HttpResponse.json({ success: true, responseStatusCode: 200, responseMessage: "ok", result });

describe("follow-up helpers", () => {
  const now = new Date(2026, 11, 9, 15, 0); // Wed 9 Dec, 15:00 local

  it("labels due times", () => {
    expect(dueLabel(new Date(2026, 11, 9, 14, 0), now)).toEqual({ text: "Overdue · 1h", tone: "danger" });
    expect(dueLabel(new Date(2026, 11, 7, 14, 0), now).text).toBe("Overdue · 2d");
    expect(dueLabel(new Date(2026, 11, 9, 18, 30), now).tone).toBe("warning");
    expect(dueLabel(new Date(2026, 11, 9, 18, 30), now).text).toMatch(/^Today /);
    expect(dueLabel(new Date(2026, 11, 10, 10, 0), now).text).toMatch(/^Tomorrow /);
    expect(dueLabel(null, now)).toEqual({ text: "No date", tone: "muted" });
  });

  it("offers quick times, all in the future, Monday at 10", () => {
    const q = quickTimes(now);
    expect(q.map((x) => x.label)).toEqual(["In 1 hour", "In 3 hours", "Tomorrow 10 AM", "In 3 days", "Next Monday"]);
    expect(q.every((x) => x.at.getTime() > now.getTime())).toBe(true);
    const monday = q[4].at;
    expect([monday.getDay(), monday.getHours(), monday.getDate()]).toEqual([1, 10, 14]);
    // On a Monday "next Monday" is a week later, not today.
    expect(quickTimes(new Date(2026, 11, 14, 9, 0))[4].at.getDate()).toBe(21);
  });

});

describe("reply window", () => {
  const now = new Date("2026-04-28T12:00:00Z");
  const convo = (platform: string, expires: string | null) => ({ platform, customerWindowExpiresAt: expires }) as never;

  it("covers WhatsApp and Instagram; red under an hour, amber under three", () => {
    expect(liveWindow(convo("chatbot", null), now).state).toBe("none");
    const ig = liveWindow(convo("instagram", "2026-04-28T20:00:00Z"), now);
    expect([ig.state, windowUrgency(ig)]).toEqual(["open", null]);
    const soon = liveWindow(convo("whatsapp", "2026-04-28T14:30:00Z"), now);
    expect([soon.state, windowUrgency(soon), windowCountdown(soon)]).toEqual(["expiring", "warning", "2h 30m left"]);
    const now45 = liveWindow(convo("whatsapp", "2026-04-28T12:45:00Z"), now);
    expect([windowUrgency(now45), windowCountdown(now45)]).toEqual(["critical", "45m left"]);
    expect(windowCountdown(liveWindow(convo("whatsapp", "2026-04-28T11:00:00Z"), now))).toBe("Closed");
  });

  it("asks the API for the expiring tab with the chosen hours", async () => {
    let asked = "";
    server.use(
      http.get("*/account/a1/inbox/conversations", ({ request }) => {
        asked = new URL(request.url).search;
        return ok({ docs: [], counts: { all: 0, channels: {}, unread: 0, unassigned: 0, mine: 0, window: { active: 4, expiring: 2, expired: 9, within: 12 } }, meta: { page: 1, limit: 30, totalDocs: 0, hasNextPage: false } });
      }),
    );
    const res = await inboxApi.list("a1", { platform: "all", view: "all", search: "", page: 1, limit: 30, window: "expiring", within: 12, waiting: false });
    const params = new URLSearchParams(asked);
    expect([params.get("window"), params.get("within"), params.get("waiting")]).toEqual(["expiring", "12", "false"]);
    expect(res.counts.window).toEqual({ active: 4, expiring: 2, expired: 9, within: 12 });

    await inboxApi.list("a1", { platform: "all", view: "all", search: "", page: 1, limit: 30, window: "all" });
    expect(new URLSearchParams(asked).has("window")).toBe(false);
  });
});

describe("follow-up store", () => {
  beforeEach(() => useFollowUpStore.setState({ entries: {} }));
  const target = { type: "conversation" as const, id: "c1" };
  const item = (id: string, dueAt: string, done = false) => ({ id, title: id, dueAt, done, completedAt: null, assignee: null, entityType: "conversation", entityId: "c1", linked: false, createdAt: null });

  it("loads once, sorts soonest first and adds in place", async () => {
    let calls = 0;
    server.use(
      http.get("*/account/a1/inbox/conversations/c1/follow-ups", () => {
        calls += 1;
        return ok({ docs: [item("later", "2026-12-12T10:00:00Z"), item("done", "2026-12-01T10:00:00Z", true), item("soon", "2026-12-10T10:00:00Z")] });
      }),
      http.post("*/account/a1/inbox/conversations/c1/follow-ups", async ({ request }) => {
        const body = (await request.json()) as { title: string; dueAt: string };
        return ok({ doc: item(body.title, body.dueAt) });
      }),
    );
    await Promise.all([useFollowUpStore.getState().load("a1", target), useFollowUpStore.getState().load("a1", target)]);
    expect(calls).toBe(1);
    expect(useFollowUpStore.getState().entries["conversation:c1"].items.map((x) => x.id)).toEqual(["soon", "later", "done"]);

    await useFollowUpStore.getState().add("a1", target, { title: "first", dueAt: "2026-12-09T18:00:00Z" });
    expect(useFollowUpStore.getState().entries["conversation:c1"].items.map((x) => x.id)).toEqual(["first", "soon", "later", "done"]);
  });

  it("undoes a tick when the server says no", async () => {
    useFollowUpStore.setState({ entries: { "conversation:c1": { items: [item("x", "2026-12-10T10:00:00Z")] as never, loading: false, error: null, loaded: true } } });
    server.use(http.patch("*/account/a1/follow-ups/x", () => HttpResponse.json({ success: false, responseStatusCode: 403, responseMessage: "No access", result: null }, { status: 403 })));
    await expect(useFollowUpStore.getState().setDone("a1", target, "x", true)).rejects.toBeTruthy();
    expect(useFollowUpStore.getState().entries["conversation:c1"].items[0].done).toBe(false);
  });
});
