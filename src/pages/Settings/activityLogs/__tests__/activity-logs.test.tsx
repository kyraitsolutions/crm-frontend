import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import ActivityLogsPage, { dayLabel, toQueryDates } from "../ActivityLogsPage";
import { activityLogService } from "../service/activity-log.service";
import type { ActivityLog } from "../types/activity-log.type";

// Settings › Data › Activity log: grouped by day, filters reach the API, changed fields expand.

vi.mock("@/stores", async (orig) => ({
  ...(await orig<object>()),
  useAuthStore: (pick: (s: unknown) => unknown) => pick({ user: { email: "o@x.com", permissions: ["*"] }, accountId: "w1" }),
}));

const log = (id: string, extra: Partial<ActivityLog>): ActivityLog => ({
  id,
  actor: { type: "user", id: "u1", name: "Asha Rao" },
  organizationId: "o1",
  accountId: "w1",
  entityType: "lead",
  entityId: "l1",
  action: "lead.created",
  changes: {},
  metadata: { name: "Riya Shah" },
  createdAt: new Date().toISOString(),
  ...extra,
});

const getLogs = () => vi.spyOn(activityLogService, "getLogs");

beforeEach(() => {
  getLogs().mockResolvedValue({
    data: {
      docs: [log("1", {}), log("2", { action: "lead.updated", changes: { status: { from: "new", to: "won" } } })],
      pagination: { page: 1, totalPages: 1, totalDocs: 2 },
    },
  } as never);
});
afterEach(() => vi.restoreAllMocks());

const renderPage = () =>
  render(
    <MemoryRouter>
      <ActivityLogsPage />
    </MemoryRouter>,
  );

describe("Settings › Activity log", () => {
  it("helpers: day labels and full-day date ranges", () => {
    expect(dayLabel(new Date())).toBe("Today");
    const { startDate, endDate } = toQueryDates({ from: "2026-12-01", to: "2026-12-03" });
    expect(new Date(startDate).getDate()).toBe(1);
    expect(new Date(endDate).getHours()).toBe(23);
    expect(toQueryDates({ from: "", to: "" })).toEqual({ startDate: "", endDate: "" });
  });

  it("groups entries under Today and expands the changed fields", async () => {
    renderPage();
    const today = await screen.findByRole("region", { name: "Today" });
    expect(within(today).getAllByRole("listitem")).toHaveLength(2);
    expect(within(today).getAllByText("Asha Rao").length).toBe(2);
    await userEvent.setup().click(within(today).getByRole("button", { name: /view changes/i }));
    expect(within(today).getByRole("button", { name: /hide changes/i })).toHaveAttribute("aria-expanded", "true");
  });

  it("sends the search to the API after a pause", async () => {
    const spy = getLogs();
    renderPage();
    await screen.findByRole("region", { name: "Today" });
    await userEvent.setup().type(screen.getByLabelText("Search activity"), "riya");
    await waitFor(() => expect(spy).toHaveBeenLastCalledWith("w1", expect.objectContaining({ search: "riya", page: 1 })));
    expect(screen.getByRole("button", { name: /clear/i })).toBeInTheDocument();
  });

  it("shows an error with a retry", async () => {
    getLogs().mockRejectedValue(new Error("down"));
    renderPage();
    expect(await screen.findByRole("alert")).toHaveTextContent(/couldn't load/i);
  });
});
