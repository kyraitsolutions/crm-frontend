import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("notistack", async (importOriginal) => ({
  ...(await importOriginal<typeof import("notistack")>()),
  enqueueSnackbar: () => undefined,
}));

import { buildNav, findActive } from "@/components/shell/nav-config";
import { PERMISSIONS } from "@/rbac";
import { useAccountAccessStore } from "@/stores/account-access.store";
import { server } from "@/test/msw/server";

import CareersApplicationPage from "../CareersApplicationPage";
import { cleanJob, validateJob } from "../CareersJobEditorPage";
import CareersJobsPage from "../CareersJobsPage";
import CareersSettingsPage from "../CareersSettingsPage";
import { EMPTY_JOB, jobPageLink, jobState, normalizeSettings, useCareersEnabledStore, useCareersSettingsStore, type TLinkedinStatus } from "../careers.api";

const ok = (result: unknown, status = 200) => HttpResponse.json({ success: true, responseStatusCode: status, responseMessage: "ok", result }, { status });
const ACC = "/dashboard/account/acc1";
const CAREERS = [PERMISSIONS.CAREERS.VIEW, PERMISSIONS.CAREERS.EDIT];

const JOB = {
  ...EMPTY_JOB,
  id: "j1",
  slug: "qa-engineer",
  title: "QA Engineer",
  department: "Engineering",
  status: "open",
  live: true,
  publishedAt: "2026-12-01T00:00:00.000Z",
  createdAt: "2026-12-01T00:00:00.000Z",
  updatedAt: "2026-12-20T00:00:00.000Z",
  applications: 4,
  newApplications: 2,
};

const LINKEDIN: TLinkedinStatus = {
  configured: true,
  allowed: true,
  orgPosting: false,
  connected: true,
  expired: false,
  member: { name: "Asha Rao", email: "asha@kyra.test", picture: "" },
  expiresAt: "2027-02-20T00:00:00.000Z",
  connectedAt: "2026-12-20T00:00:00.000Z",
  authors: [{ urn: "urn:li:person:abc", name: "Asha Rao", kind: "person" }],
  author: "urn:li:person:abc",
};

const SETTINGS = normalizeSettings({
  notifyEmails: [],
  defaultEmail: "team@kyra.test",
  careersPageUrl: "https://acme.test/careers",
  linkedinAllowed: true,
  publicApi: { jobs: "https://api.test/api/public/careers/acc1/jobs", job: "https://api.test/api/public/careers/acc1/jobs/{slug}", apply: "https://api.test/api/public/careers/acc1/apply" },
  linkedin: LINKEDIN,
});

const APP = {
  id: "a1",
  jobId: "j1",
  jobTitle: "QA Engineer",
  name: "Priya Sharma",
  email: "priya@example.com",
  phone: "+919876543210",
  currentLocation: "Noida",
  experience: "2 years",
  stage: "new",
  rating: 0,
  resume: { fileName: "Priya Sharma - QA Engineer.pdf", size: 120_000, emailedTo: ["hr@kyra.test"], emailedAt: "2026-12-20T10:00:00.000Z" },
  notesCount: 0,
  createdAt: "2026-12-20T10:00:00.000Z",
  updatedAt: "2026-12-20T10:00:00.000Z",
  currentCompany: "",
  noticePeriod: "30 days",
  linkedinUrl: "https://linkedin.com/in/priya",
  portfolioUrl: "",
  coverNote: "I love testing.",
  consentAt: "2026-12-20T10:00:00.000Z",
  source: { page: "https://kyraitsolutions.com/careers/qa-engineer" },
  notes: [],
  history: [{ stage: "new", byName: "Website", at: "2026-12-20T10:00:00.000Z" }],
};

describe("careers navigation", () => {
  it("is hidden unless the workspace has careers switched on", () => {
    const ids = (careers: boolean) => buildNav("acc1", CAREERS, { careers }).flatMap((s) => s.items.map((i) => i.id));
    expect(ids(false)).not.toContain("careers");
    expect(ids(true)).toContain("careers");
    // On, but without the permission: still hidden.
    expect(buildNav("acc1", [PERMISSIONS.LEADS.VIEW], { careers: true }).flatMap((s) => s.items.map((i) => i.id))).not.toContain("careers");
  });

  it("highlights Jobs on job pages and Applications on application pages", () => {
    const nav = buildNav("acc1", CAREERS, { careers: true });
    expect(findActive(nav, `${ACC}/careers`)?.child?.id).toBe("careers-jobs");
    expect(findActive(nav, `${ACC}/careers/jobs/j1`)?.child?.id).toBe("careers-jobs");
    expect(findActive(nav, `${ACC}/careers/applications/a1`)?.child?.id).toBe("careers-applications");
    expect(findActive(nav, `${ACC}/careers/settings`)?.child?.id).toBe("careers-settings");
  });
});

describe("job rules", () => {
  it("asks for title, team and location, and drops empty lines", () => {
    expect(Object.keys(validateJob({ ...EMPTY_JOB, location: " " }))).toEqual(["title", "department", "location"]);
    expect(cleanJob({ ...EMPTY_JOB, title: " QA ", skills: [" Postman ", "", "  "] })).toMatchObject({ title: "QA", skills: ["Postman"] });
  });

  it("builds a job's link on the workspace's own careers page", () => {
    expect(jobPageLink("https://acme.test/careers/", "qa-engineer")).toBe("https://acme.test/careers/qa-engineer");
    expect(jobPageLink("https://acme.test/jobs?id={slug}", "qa engineer")).toBe("https://acme.test/jobs?id=qa%20engineer");
    expect(jobPageLink("", "qa-engineer")).toBe("");
    expect(jobPageLink("javascript:alert(1)", "qa-engineer")).toBe("");
  });

  it("fills in settings an older server doesn't send", () => {
    expect(normalizeSettings({ notifyEmails: ["a@b.co"], defaultEmail: "x@y.co" })).toMatchObject({ websiteEnabled: true, careersPageUrl: "", linkedin: null });
  });

  it("names the state a reader cares about", () => {
    expect(jobState({ status: "open", live: true, closesAt: null }).label).toBe("Live");
    expect(jobState({ status: "open", live: false, closesAt: "2026-01-01" }).label).toBe("Expired");
    expect(jobState({ status: "draft", live: false, closesAt: null }).label).toBe("Draft");
  });
});

describe("Jobs page", () => {
  let patches: unknown[];
  beforeEach(() => {
    patches = [];
    useAccountAccessStore.setState({ permissions: CAREERS } as never);
    useCareersEnabledStore.setState({ byAccount: { acc1: true } });
    useCareersSettingsStore.setState({ byAccount: { acc1: SETTINGS } });
    server.use(
      http.get("*/careers/:accountId/settings", () => ok({ doc: SETTINGS })),
      http.get("*/careers/:accountId/jobs", () => ok({ docs: [{ ...JOB, linkedinPost: { url: "https://www.linkedin.com/feed/update/urn:li:share:1/", authorName: "Asha Rao", postedAt: "2026-12-21T00:00:00.000Z" } }, { ...JOB, id: "j2", slug: "designer", title: "Designer", department: "Design", status: "draft", live: false, applications: 0, newApplications: 0 }], general: { applications: 3, newApplications: 1 } })),
      http.patch("*/careers/:accountId/jobs/:jobId", async ({ request }) => {
        patches.push(await request.json());
        return ok({ doc: { ...JOB, status: "closed", live: false } });
      }),
    );
  });

  const renderJobs = () =>
    render(
      <MemoryRouter initialEntries={[`${ACC}/careers`]}>
        <Routes>
          <Route path="/dashboard/account/:accountId/careers" element={<CareersJobsPage />} />
        </Routes>
      </MemoryRouter>,
    );

  it("lists jobs with their state and applicant counts, and closes a job", async () => {
    renderJobs();
    const row = (await screen.findByRole("link", { name: "QA Engineer" })).closest("li")!;
    expect(within(row).getByText("Live")).toBeInTheDocument();
    expect(within(row).getByText("2 new")).toBeInTheDocument();
    expect(screen.getByText("General applications")).toBeInTheDocument();

    await userEvent.click(within(row).getByRole("switch", { name: "QA Engineer takes applications" }));
    await waitFor(() => expect(patches).toEqual([{ status: "closed" }]));
    expect(await within(row).findByText("Closed", { selector: "span.rounded-full" })).toBeInTheDocument();
  });

  it("shows LinkedIn posts and posts an open job from its menu", async () => {
    const shares: unknown[] = [];
    server.use(
      http.get("*/careers/:accountId/jobs/:jobId/linkedin", () => ok({ doc: { text: "We're hiring: QA Engineer", link: "https://acme.test/careers/qa-engineer", status: LINKEDIN, lastPost: null } })),
      http.post("*/careers/:accountId/jobs/:jobId/linkedin", async ({ request }) => {
        shares.push(await request.json());
        return ok({ doc: { urn: "urn:li:share:2", url: "https://www.linkedin.com/feed/update/urn:li:share:2/", author: LINKEDIN.author, authorName: "Asha Rao", postedAt: "2026-12-25T00:00:00.000Z" } }, 201);
      }),
    );
    renderJobs();
    const row = (await screen.findByRole("link", { name: "QA Engineer" })).closest("li")!;
    expect(within(row).getByText("On LinkedIn")).toBeInTheDocument();

    await userEvent.click(within(row).getByRole("button", { name: "More for QA Engineer" }));
    expect(await screen.findByRole("menuitem", { name: /View on website/ })).toHaveAttribute("href", "https://acme.test/careers/qa-engineer");
    await userEvent.click(screen.getByRole("menuitem", { name: /Post on LinkedIn again/ }));

    const dialog = await screen.findByRole("dialog");
    const text = await within(dialog).findByRole("textbox", { name: "Post text" });
    expect(text).toHaveValue("We're hiring: QA Engineer");
    await userEvent.type(text, " today");
    await userEvent.click(within(dialog).getByRole("button", { name: /Post on LinkedIn/ }));
    await waitFor(() => expect(shares).toEqual([{ text: "We're hiring: QA Engineer today", author: LINKEDIN.author }]));
  });

  it("filters to drafts", async () => {
    renderJobs();
    await screen.findByText("QA Engineer");
    await userEvent.click(screen.getByRole("radio", { name: /Drafts/ }));
    expect(screen.queryByText("QA Engineer")).not.toBeInTheDocument();
    expect(screen.getByText("Designer")).toBeInTheDocument();
  });

  it("explains instead of loading when careers is off in this workspace", async () => {
    useCareersEnabledStore.setState({ byAccount: { acc1: false } });
    renderJobs();
    expect(screen.getByText("Careers isn't available in this workspace")).toBeInTheDocument();
  });
});

describe("Settings page", () => {
  let puts: unknown[];
  beforeEach(() => {
    puts = [];
    useAccountAccessStore.setState({ permissions: CAREERS } as never);
    useCareersEnabledStore.setState({ byAccount: { acc1: true } });
    server.use(
      http.get("*/careers/:accountId/settings", () => ok({ doc: { notifyEmails: [], defaultEmail: "team@kyra.test" } })),
      http.put("*/careers/:accountId/settings", async ({ request }) => {
        const body = (await request.json()) as { notifyEmails?: string[]; careersPageUrl?: string };
        puts.push(body);
        return ok({ doc: { notifyEmails: body.notifyEmails ?? [], careersPageUrl: body.careersPageUrl ?? "", defaultEmail: "team@kyra.test" } });
      }),
    );
  });

  const renderSettings = () =>
    render(
      <MemoryRouter initialEntries={[`${ACC}/careers/settings`]}>
        <Routes>
          <Route path="/dashboard/account/:accountId/careers/settings" element={<CareersSettingsPage />} />
        </Routes>
      </MemoryRouter>,
    );

  it("falls back to the workspace email, checks addresses, and saves the list", async () => {
    renderSettings();
    expect(await screen.findByText(/Leave empty to use the workspace email, team@kyra.test/)).toBeInTheDocument();
    const save = within(screen.getByRole("region", { name: "Application emails" })).getByRole("button", { name: /Save/ });
    expect(save).toBeDisabled();

    const first = screen.getByRole("textbox", { name: "Send applications to, line 1" });
    await userEvent.type(first, "not-an-email");
    expect(screen.getByRole("alert")).toHaveTextContent("not-an-email");
    expect(save).toBeDisabled();

    await userEvent.clear(first);
    await userEvent.type(first, " HR@Kyra.test{Enter}");
    await userEvent.type(screen.getByRole("textbox", { name: "Send applications to, line 2" }), "lead@kyra.test");
    await userEvent.click(save);
    await waitFor(() => expect(puts).toEqual([{ notifyEmails: ["hr@kyra.test", "lead@kyra.test"] }]));
  });

  it("checks and saves the careers page address", async () => {
    renderSettings();
    const card = await screen.findByRole("region", { name: "Careers page on your website" });
    const save = within(card).getByRole("button", { name: /Save/ });
    const input = within(card).getByRole("textbox", { name: /Careers page address/ });
    await userEvent.type(input, "acme.test");
    expect(within(card).getByText("Start with https://")).toBeInTheDocument();
    expect(save).toBeDisabled();
    await userEvent.clear(input);
    await userEvent.type(input, "https://acme.test/careers");
    expect(within(card).getByText(/https:\/\/acme.test\/careers\/frontend-developer/)).toBeInTheDocument();
    await userEvent.click(save);
    await waitFor(() => expect(puts).toEqual([{ careersPageUrl: "https://acme.test/careers" }]));
  });

  it("shows the LinkedIn connection, or nothing when Kyra hasn't allowed it", async () => {
    server.use(http.get("*/careers/:accountId/settings", () => ok({ doc: SETTINGS })));
    const { unmount } = renderSettings();
    const card = await screen.findByRole("region", { name: "LinkedIn" });
    expect(within(card).getByText("Asha Rao")).toBeInTheDocument();
    expect(within(card).getByRole("button", { name: /Reconnect/ })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Website API" })).toHaveTextContent("https://api.test/api/public/careers/acc1/apply");
    unmount();

    server.use(http.get("*/careers/:accountId/settings", () => ok({ doc: { ...SETTINGS, linkedin: null } })));
    renderSettings();
    await screen.findByRole("region", { name: "Website API" });
    expect(screen.queryByRole("region", { name: "LinkedIn" })).not.toBeInTheDocument();
  });
});

describe("Application page", () => {
  let patches: unknown[];
  beforeEach(() => {
    patches = [];
    useAccountAccessStore.setState({ permissions: CAREERS } as never);
    useCareersEnabledStore.setState({ byAccount: { acc1: true } });
    server.use(
      http.get("*/careers/:accountId/applications/:id", () => ok({ doc: APP })),
      http.patch("*/careers/:accountId/applications/:id", async ({ request }) => {
        const body = (await request.json()) as Record<string, unknown>;
        patches.push(body);
        return ok({ doc: { ...APP, ...body, history: [{ stage: "shortlisted", byName: "Asha", at: "2026-12-21T10:00:00.000Z" }, ...APP.history] } });
      }),
      http.post("*/careers/:accountId/applications/:id/notes", async ({ request }) => {
        const { text } = (await request.json()) as { text: string };
        return ok({ doc: { ...APP, notes: [{ id: "n1", text, authorName: "Asha", createdAt: "2026-12-21T10:00:00.000Z" }] } }, 201);
      }),
    );
  });

  const renderApp = () =>
    render(
      <MemoryRouter initialEntries={[`${ACC}/careers/applications/a1`]}>
        <Routes>
          <Route path="/dashboard/account/:accountId/careers/applications/:applicationId" element={<CareersApplicationPage />} />
        </Routes>
      </MemoryRouter>,
    );

  it("shows the applicant, where the resume went, and saves rating and notes", async () => {
    renderApp();
    expect(await screen.findByRole("heading", { name: "Priya Sharma" })).toBeInTheDocument();
    expect(screen.getByText(/Emailed to hr@kyra.test/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /linkedin.com\/in\/priya/ })).toHaveAttribute("href", "https://linkedin.com/in/priya");

    await userEvent.click(screen.getByRole("radio", { name: "4 stars" }));
    await waitFor(() => expect(patches).toEqual([{ rating: 4 }]));

    await userEvent.type(screen.getByLabelText("New note"), "Good first round");
    await userEvent.click(screen.getByRole("button", { name: /Add note/ }));
    expect(await screen.findByText("Good first round")).toBeInTheDocument();
  });
});
