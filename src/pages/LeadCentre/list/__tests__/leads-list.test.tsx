import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

const toasts = vi.hoisted(() => [] as { message: string; variant?: string }[]);
vi.mock("notistack", async (importOriginal) => ({
  ...(await importOriginal<typeof import("notistack")>()),
  enqueueSnackbar: (message: string, options?: { variant?: string }) => toasts.push({ message, variant: options?.variant }),
}));

const reports = vi.hoisted(() => [] as unknown[]);
vi.mock("../lead-report", () => ({ downloadLeadReport: (input: unknown) => reports.push(input) }));

import { useConfigurationStore } from "@/pages/Settings/configuration/store/configuration.store";
import { PERMISSIONS } from "@/rbac";
import { useAuthStore } from "@/stores";
import { useAccountAccessStore } from "@/stores/account-access.store";
import { useTeamsStore } from "@/stores/team.store";
import { server } from "@/test/msw/server";

import LeadsCentrePage from "../LeadsCentrePage";
import { formatRange, formatShortDay, paramsFromQuery, payloadFromQuery, queryFromParams, timeAgo, EMPTY_QUERY } from "../lead-list.model";

const ok = (result: unknown) => HttpResponse.json({ success: true, responseStatusCode: 200, responseMessage: "ok", result });

const lead = (id: string, name: string, extra: Record<string, unknown> = {}) => ({
  id,
  name,
  email: `${name.split(" ")[0].toLowerCase()}@example.com`,
  phone: "+919876543210",
  stage: "new",
  status: "active",
  source: { name: "whatsapp" },
  owner: null,
  assignedTo: null,
  score: 72,
  createdAt: "2026-12-04T10:00:00.000Z",
  updatedAt: "2026-12-08T08:00:00.000Z",
  ...extra,
});

describe("lead list query", () => {
  it("round-trips through the URL and drops bad values", () => {
    const query = { ...EMPTY_QUERY, search: "priya", status: ["active", "pending"], owner: ["unassigned"], from: "2026-12-01", to: "2026-12-04", followUp: "today" as const, sort: "score" as const, page: 3, size: 50 };
    expect(queryFromParams(paramsFromQuery(query))).toEqual(query);
    expect(paramsFromQuery(EMPTY_QUERY).toString()).toBe("");
    const bad = queryFromParams(new URLSearchParams("size=999&page=-2&sort=$where&from=yesterday&due=soon"));
    expect(bad).toMatchObject({ size: 25, page: 1, sort: "newest", from: "", followUp: "" });
  });

  it("sends lists, local day bounds and the sort field", () => {
    const payload = payloadFromQuery({ ...EMPTY_QUERY, status: ["pending"], owner: ["u1"], from: "2026-12-01", to: "2026-12-01", sort: "name" });
    expect(payload.filters.status).toEqual(["pending"]);
    expect(payload.assignedTo).toEqual(["u1"]);
    expect(payload.sort).toEqual({ field: "name", order: "asc" });
    expect(new Date(payload.dateRange!.startDate!).getDate()).toBe(1);
    expect(new Date(payload.dateRange!.endDate!).getHours()).toBe(23);
    expect(payloadFromQuery(EMPTY_QUERY).dateRange).toBeNull();
  });

  it("formats ranges, short dates and time ago", () => {
    expect(formatRange("2026-12-01", "2026-12-04")).toBe("01–04 Dec 2026");
    expect(formatRange("2026-11-28", "2026-12-04")).toBe("28 Nov – 04 Dec 2026");
    expect(formatRange("", "")).toBe("Any date");
    expect(formatShortDay("2026-12-04T10:00:00", new Date("2026-12-08"))).toBe("04 Dec");
    expect(formatShortDay("2025-12-04T10:00:00", new Date("2026-12-08"))).toBe("04 Dec 2025");
    const now = new Date("2026-12-08T12:00:00Z").getTime();
    expect(timeAgo("2026-12-08T10:00:00Z", now)).toBe("2h ago");
    expect(timeAgo("2026-12-07T10:00:00Z", now)).toBe("Yesterday");
  });
});

function Where() {
  const location = useLocation();
  return <output data-testid="where">{location.search}</output>;
}

const renderPage = (path = "/leads") =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route
          path="/leads"
          element={
            <>
              <LeadsCentrePage />
              <Where />
            </>
          }
        />
      </Routes>
    </MemoryRouter>,
  );

describe("LeadsCentrePage", () => {
  let bodies: Record<string, unknown>[];
  let bulkBody: Record<string, unknown> | null;
  let reportBody: Record<string, unknown> | null;

  beforeEach(() => {
    toasts.length = 0;
    bodies = [];
    bulkBody = null;
    reportBody = null;
    reports.length = 0;
    localStorage.clear();
    useAuthStore.setState({ accountId: "acc1" } as never);
    useAccountAccessStore.setState({ permissions: [PERMISSIONS.LEADS.VIEW, PERMISSIONS.LEADS.CREATE, PERMISSIONS.LEADS.UPDATE, PERMISSIONS.LEADS.EXPORT] } as never);
    useConfigurationStore.setState({
      getConfigurationByType: async () => [
        { _id: "s1", key: "new", label: "New", color: "#2563eb", order: 1 },
        { _id: "s2", key: "qualified", label: "Qualified", color: "#16a34a", order: 2 },
        { _id: "s3", key: "contacted", label: "Contacted", color: "#0891b2", order: 3 },
        { _id: "s4", key: "won", label: "Converted", color: "#059669", order: 4 },
      ],
    } as never);
    useTeamsStore.setState({ getTeams: async () => [{ userId: "u1", email: "neha@example.com", userProfile: { firstName: "Neha", lastName: "Gupta" } }] } as never);
    server.use(
      http.post("*/account/:accountId/leads", async ({ request }) => {
        const body = (await request.json()) as Record<string, unknown>;
        bodies.push(body);
        const filters = (body.filters ?? {}) as { status?: string[] };
        const priya = lead("l1", "Priya Sharma", { nextFollowUp: { id: "t1", title: "Send the price list", dueAt: new Date(Date.now() - 3 * 3_600_000).toISOString(), fromChat: true, open: 2 } });
        const docs = body.followUp === "overdue" ? [priya] : filters.status?.includes("pending") ? [lead("l2", "Rahul Verma", { status: "pending" })] : [priya, lead("l2", "Rahul Verma", { status: "pending" })];
        return ok({ docs, pagination: { totalDocs: docs.length, totalPages: 1 }, counts: { status: { active: 1, pending: 1 }, followUp: { overdue: 1, today: 0, week: 4 } }, summary: { total: 40, byStatus: { active: 30, pending: 10 }, byStage: { new: 20, contacted: 12, won: 8 } } });
      }),
      http.post("*/account/:accountId/leads/bulk-update", async ({ request }) => {
        bulkBody = (await request.json()) as Record<string, unknown>;
        return ok({ updated: (bulkBody.ids as string[]) ?? [], failed: [], missing: [] });
      }),
      http.post("*/account/:accountId/leads/report", async ({ request }) => {
        reportBody = (await request.json()) as Record<string, unknown>;
        return ok({ doc: { total: 40, byStatus: [], byStage: [], bySource: [], byOwner: [], byDay: [] } });
      }),
    );
  });

  it("loads once and shows the rows with their labels", async () => {
    renderPage();
    expect((await screen.findAllByRole("link", { name: "Priya Sharma" }))[0]).toBeInTheDocument();
    expect(screen.getAllByText("Rahul Verma").length).toBeGreaterThan(0);
    const table = screen.getByRole("table");
    expect(within(table).getAllByText("Open").length).toBeGreaterThan(0);
    expect(within(table).getAllByText("Pending").length).toBeGreaterThan(0);
    expect(within(table).getAllByText("WhatsApp").length).toBeGreaterThan(0);
    expect(within(table).getAllByText("+91 98765 43210").length).toBe(2);
    // Phone cards are in the page too (CSS shows one or the other).
    expect(screen.getAllByRole("link", { name: "Priya Sharma" })).toHaveLength(2);
    await waitFor(() => expect(bodies.length).toBe(1));
    expect(bodies[0]).toMatchObject({ page: 1, limit: 25, withCounts: true, sort: { field: "createdAt", order: "desc" } });
  });

  it("filters by status from the panel, shows counts and a chip, and keeps it in the URL", async () => {
    renderPage();
    await screen.findAllByRole("link", { name: "Priya Sharma" });
    await userEvent.click(screen.getByRole("button", { name: /^Filters/ }));
    const pending = await screen.findByRole("checkbox", { name: /Pending/ });
    expect(pending).toHaveTextContent("1");
    await userEvent.click(pending);
    await waitFor(() => expect(screen.getByTestId("where")).toHaveTextContent("status=pending"));
    await waitFor(() => expect(bodies.at(-1)).toMatchObject({ filters: { status: ["pending"] } }));
    expect(screen.getByText("Status: Pending")).toBeInTheDocument();
    await waitFor(() => expect(screen.queryAllByRole("link", { name: "Priya Sharma" })).toHaveLength(0));
  });

  it("shows the next follow-up and filters by Overdue / Today / This week", async () => {
    renderPage();
    await screen.findAllByRole("link", { name: "Priya Sharma" });
    const table = screen.getByRole("table");
    expect(within(table).getByText("Overdue · 3h")).toBeInTheDocument();
    expect(within(table).getByText("Send the price list")).toBeInTheDocument();
    expect(within(table).getByLabelText("Set on a chat")).toBeInTheDocument();
    expect(within(table).getByText("+1")).toBeInTheDocument();
    const group = screen.getByRole("radiogroup", { name: "Follow-ups due" });
    expect(within(group).getByRole("radio", { name: "All" })).toHaveAttribute("aria-checked", "true");
    expect(within(group).getByRole("radio", { name: /This week/ })).toHaveTextContent("4");
    await userEvent.click(within(group).getByRole("radio", { name: /Overdue/ }));
    await waitFor(() => expect(screen.getByTestId("where")).toHaveTextContent("due=overdue"));
    await waitFor(() => expect(bodies.at(-1)).toMatchObject({ followUp: "overdue", tzOffset: new Date().getTimezoneOffset() }));
    expect(screen.getByText("Follow-up: Overdue")).toBeInTheDocument();
    await waitFor(() => expect(screen.queryAllByRole("link", { name: "Rahul Verma" })).toHaveLength(0));
    await userEvent.click(screen.getByRole("button", { name: "Remove Follow-up: Overdue" }));
    await waitFor(() => expect(screen.getByTestId("where")).not.toHaveTextContent("due="));
  });

  it("opens with the filters from the URL", async () => {
    renderPage("/leads?status=pending&sort=score&size=50");
    await screen.findAllByRole("link", { name: "Rahul Verma" });
    expect(bodies[0]).toMatchObject({ limit: 50, filters: { status: ["pending"] }, sort: { field: "score", order: "desc" } });
    expect(screen.getByRole("button", { name: "Sort: Highest score" })).toBeInTheDocument();
  });

  it("selects the page and assigns the selection in one request", async () => {
    renderPage();
    await screen.findAllByRole("link", { name: "Priya Sharma" });
    await userEvent.click(screen.getByRole("checkbox", { name: "Select all on this page" }));
    const bar = screen.getByRole("region", { name: "Bulk actions" });
    expect(within(bar).getByText("2 selected")).toBeInTheDocument();
    await userEvent.click(within(bar).getByRole("button", { name: /Assign/ }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "Neha Gupta" }));
    await waitFor(() => expect(bulkBody).toEqual({ ids: ["l1", "l2"], set: { assignedTo: "u1" } }));
    await waitFor(() => expect(screen.queryByRole("region", { name: "Bulk actions" })).not.toBeInTheDocument());
    expect(toasts.at(-1)?.variant).toBe("success");
  });

  it("hides edit and export actions without permission", async () => {
    useAccountAccessStore.setState({ permissions: [PERMISSIONS.LEADS.VIEW] } as never);
    renderPage();
    await screen.findAllByRole("link", { name: "Priya Sharma" });
    expect(screen.queryByRole("link", { name: /Add lead/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Export" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Change stage/ })).not.toBeInTheDocument();
  });

  it("shows a retry when the list fails, and the no-match state after filtering", async () => {
    server.use(http.post("*/account/:accountId/leads", () => HttpResponse.json({ success: false, responseStatusCode: 500, responseMessage: "Database is busy" }, { status: 500 })));
    renderPage();
    expect(await screen.findByText("Leads could not be loaded")).toBeInTheDocument();
    expect(screen.getByText("Database is busy")).toBeInTheDocument();

    server.use(http.post("*/account/:accountId/leads", () => ok({ docs: [], pagination: { totalDocs: 0, totalPages: 1 }, counts: { status: {} } })));
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("No leads yet")).toBeInTheDocument();
  });

  it("says nothing matches when a search finds nothing", async () => {
    server.use(http.post("*/account/:accountId/leads", () => ok({ docs: [], pagination: { totalDocs: 0, totalPages: 1 } })));
    renderPage("/leads?q=zzz");
    expect(await screen.findByText("No leads match")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Clear filters" }));
    await waitFor(() => expect(screen.getByTestId("where")).toHaveTextContent(""));
  });

  it("shows the summary cards and filters by a card", async () => {
    renderPage();
    const cards = await screen.findByRole("group", { name: "Lead summary" });
    await waitFor(() => expect(within(cards).getByRole("button", { name: /Total leads/i })).toHaveTextContent("40"));
    expect(within(cards).getByRole("button", { name: /Total leads/i })).toHaveAttribute("aria-pressed", "true");
    expect(within(cards).getByRole("button", { name: /Open/ })).toHaveTextContent("30");
    expect(within(cards).getByRole("button", { name: /Converted/ })).toHaveTextContent("20% conversion");
    // No follow-up stage is configured, so that card is off.
    expect(within(cards).getByRole("button", { name: /Follow up/i })).toBeDisabled();

    await userEvent.click(within(cards).getByRole("button", { name: /Contacted/ }));
    await waitFor(() => expect(screen.getByTestId("where")).toHaveTextContent("stage=contacted"));
    expect(within(cards).getByRole("button", { name: /Contacted/ })).toHaveAttribute("aria-pressed", "true");
  });

  it("downloads a report for the current filters", async () => {
    renderPage("/leads?status=pending");
    await screen.findAllByRole("link", { name: "Rahul Verma" });
    await userEvent.click(screen.getByRole("button", { name: "Download report" }));
    await waitFor(() => expect(reports).toHaveLength(1));
    expect(reportBody).toMatchObject({ filters: { status: ["pending"] } });
    expect(reportBody).toHaveProperty("timeZone");
    expect(reportBody).not.toHaveProperty("page");
    expect(reports[0]).toMatchObject({ report: { total: 40 }, filters: ["Status: Pending"] });
  });

  it("filters by the assigned person from the toolbar and shows source and avatar icons", async () => {
    server.use(
      http.post("*/account/:accountId/leads", async ({ request }) => {
        bodies.push((await request.json()) as Record<string, unknown>);
        return ok({ docs: [lead("l3", "", { email: "", source: { name: "instagram" } }), lead("l4", "Amit Rao", { source: { name: "webform" } })], pagination: { totalDocs: 2, totalPages: 1 } });
      }),
    );
    renderPage();
    const table = await screen.findByRole("table");
    await within(table).findByText("Amit Rao");
    expect(within(table).getByTitle("Instagram").querySelector("svg")).not.toBeNull();
    expect(within(table).getByText("Web form")).toBeInTheDocument();
    expect(within(table).getByText("Unnamed lead").closest("td")!.querySelector("svg")).not.toBeNull();

    await userEvent.click(screen.getByRole("button", { name: "Assigned to: Everyone" }));
    await userEvent.click(await screen.findByRole("menuitemradio", { name: /Neha Gupta/ }));
    await waitFor(() => expect(bodies.at(-1)).toMatchObject({ assignedTo: ["u1"] }));
    expect(screen.getByRole("button", { name: "Assigned to: Neha Gupta" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Filters$/ })).toBeInTheDocument();
  });
});
