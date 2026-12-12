import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useAccountAccessStore } from "@/stores/account-access.store";

import CampaignDetail from "../CampaignDetail.page";
import CampaignsPage from "../campaigns.page";
import CreateCampaign from "../CreateCampaign.page";
import { whatsappBroadcastService as api } from "../services/whatsapp-broadcast.service";
import type { TMarketingTemplate } from "../types";
import { defaultVariables, previewValue, slotProblems } from "../ui/wa-ui";

// WhatsApp campaigns (Figma N7): create with template variables, list, report with retry / retarget.

const { snack } = vi.hoisted(() => ({ snack: vi.fn() }));
vi.mock("notistack", () => ({ enqueueSnackbar: snack }));
vi.mock("@/components/subscription/FeatureGate", () => ({ FeatureGate: ({ children }: { children: React.ReactNode }) => <>{children}</> }));
vi.mock("@/stores", async (orig) => ({
  ...(await orig<object>()),
  useAuthStore: (pick: (s: unknown) => unknown) => pick({ user: { email: "o@x.com" }, accountId: "w1" }),
}));

const ok = (data: unknown) => Promise.resolve({ status: 200, message: "ok", data } as never);

const OFFER: TMarketingTemplate = {
  id: "t1",
  name: "april_offer",
  language: "en",
  category: "MARKETING",
  status: "APPROVED",
  parameterFormat: "POSITIONAL",
  components: [
    { type: "HEADER", format: "IMAGE" },
    { type: "BODY", text: "Hi {{1}}, your April offer ends {{2}}." },
    { type: "BUTTONS", buttons: [{ type: "URL", text: "View plans", url: "https://kyra.test/p/{{1}}" }] },
  ],
  slots: [
    { key: "header:media", component: "header", kind: "media", name: "media", format: "IMAGE", label: "Header photo" },
    { key: "body:1", component: "body", kind: "text", name: "1", label: "Message {{1}}", example: "Asha" },
    { key: "body:2", component: "body", kind: "text", name: "2", label: "Message {{2}}", example: "30 April" },
    { key: "button:0", component: "button", kind: "url", name: "0", buttonIndex: 0, label: "Link ending for “View plans”", example: "https://kyra.test/p/april" },
  ],
};

const CAMPAIGN = {
  id: "c1",
  name: "April launch",
  templateId: "t1",
  templateName: "april_offer",
  templateLanguage: "en",
  status: "COMPLETED",
  audience: { mode: "all" },
  variables: [],
  excludeOptedOut: true,
  audienceCount: 1300,
  eligibleCount: 1248,
  excludedCount: 52,
  totalRecipients: 1248,
  sentCount: 1195,
  deliveredCount: 1100,
  readCount: 780,
  repliedCount: 120,
  failedCount: 53,
  optedOutCount: 4,
  createdAt: "2026-04-27T10:00:00.000Z",
  completedAt: "2026-04-28T10:00:00.000Z",
};

beforeEach(() => {
  snack.mockClear();
  useAccountAccessStore.setState({ permissions: ["*"] } as never);
});
afterEach(() => vi.restoreAllMocks());

describe("helpers", () => {
  it("starts names on first name, links on the example ending, files empty", () => {
    const vars = defaultVariables(OFFER);
    expect(vars.find((v) => v.key === "body:1")).toMatchObject({ source: "first_name" });
    expect(vars.find((v) => v.key === "body:2")).toMatchObject({ source: "static", value: "30 April" });
    expect(vars.find((v) => v.key === "button:0")).toMatchObject({ source: "static", value: "april" });
    expect(vars.find((v) => v.key === "header:media")).toMatchObject({ value: "" });
  });

  it("reports what's missing with the server's rules", () => {
    const problems = slotProblems(OFFER.slots, [
      { key: "header:media", source: "static", value: "http://x.test/a.jpg" },
      { key: "body:1", source: "email" },
      { key: "body:2", source: "static", value: " " },
    ]);
    expect(problems["header:media"]).toMatch(/https/);
    expect(problems["body:1"]).toMatch(/fallback/);
    expect(problems["body:2"]).toMatch(/Enter the text/);
    expect(problems["button:0"]).toBe("Choose a value");
  });

  it("previews contact fields with a sample contact", () => {
    expect(previewValue(OFFER.slots[1], { key: "body:1", source: "first_name" })).toBe("Asha");
    expect(previewValue(OFFER.slots[2], { key: "body:2", source: "static", value: "" })).toBe("{{2}}");
  });
});

function mockCreateApis() {
  vi.spyOn(api, "templates").mockReturnValue(ok({ docs: [OFFER] }));
  vi.spyOn(api, "context").mockReturnValue(ok({ doc: { isConnected: true, verifiedName: "Studio North", displayPhoneNumber: "+91 80000 00000", messagingLimitLabel: "Tier 1K", remainingQuota: 1000, qualityRating: "GREEN" } }));
  vi.spyOn(api, "audienceOptions").mockReturnValue(ok({ doc: { withPhone: 2350, optedOut: 10, sources: [{ value: "website", count: 900 }], tags: [{ value: "vip", count: 40 }] } }));
  vi.spyOn(api, "previewAudience").mockReturnValue(ok({ doc: { audience: 2350, unique: 2350, eligible: 900, excluded: 0, cost: { rate: 0.78, currency: "INR", recipients: 900, total: 702 } } }));
}

const renderCreate = (path = "/c/create") =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/c/create" element={<CreateCampaign />} />
        <Route path="*" element={<p>Report page</p>} />
      </Routes>
    </MemoryRouter>,
  );

describe("Create campaign", () => {
  it("maps template variables, blocks sending until the header photo link is set, then sends", async () => {
    mockCreateApis();
    const create = vi.spyOn(api, "createCampaign").mockReturnValue(ok({ doc: { id: "new1" } }));
    const send = vi.spyOn(api, "sendNow").mockReturnValue(ok({ doc: {} }));
    const user = userEvent.setup();
    renderCreate();

    expect(await screen.findByText("Studio North")).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("button", { name: /Send to 900/ })).toBeInTheDocument());
    expect(screen.getByText(/900 × /)).toBeInTheDocument();

    await user.click(screen.getByRole("combobox", { name: /Template/ }));
    await user.click(await screen.findByRole("option", { name: /april offer/i }));
    expect(screen.getByLabelText("Campaign name")).toHaveValue("april offer");
    // The preview fills {{1}} with the sample contact and {{2}} with the template's example.
    const preview = screen.getByLabelText("Message preview");
    expect(within(preview).getByText("Asha")).toBeInTheDocument();
    expect(within(preview).getByText("30 April")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Send to 900/ }));
    expect(create).not.toHaveBeenCalled();
    expect(await screen.findByText("Paste a public https:// link")).toBeInTheDocument();

    await user.type(screen.getByLabelText("Header photo link"), "https://cdn.test/april.jpg");
    await user.click(screen.getByRole("button", { name: /Send to 900/ }));

    await waitFor(() => expect(send).toHaveBeenCalledWith("w1", "new1"));
    const body = create.mock.calls[0][1];
    expect(body).toMatchObject({ templateId: "t1", name: "april offer", audience: { mode: "all" }, excludeOptedOut: true });
    expect(body.variables).toEqual(
      expect.arrayContaining([
        { key: "header:media", source: "static", value: "https://cdn.test/april.jpg" },
        { key: "body:1", source: "first_name", fallback: "there" },
        { key: "button:0", source: "static", value: "april" },
      ]),
    );
    expect(await screen.findByText("Report page")).toBeInTheDocument();
  });

  it("filters by source and sends the filter to the audience count", async () => {
    mockCreateApis();
    const user = userEvent.setup();
    renderCreate();
    await user.click(await screen.findByRole("radio", { name: /By source or tag/ }));
    await user.click(screen.getByRole("button", { name: /Website/ }));
    await waitFor(() =>
      expect(api.previewAudience).toHaveBeenLastCalledWith("w1", { audience: { mode: "filters", filters: { sources: ["website"] } }, excludeOptedOut: true }),
    );
  });

  it("opens a follow-up draft with its segment", async () => {
    mockCreateApis();
    vi.spyOn(api, "getCampaign").mockImplementation((_a, id) =>
      ok({ doc: id === "d1" ? { ...CAMPAIGN, id: "d1", name: "April launch · didn't read", status: "DRAFT", audience: { mode: "retarget", retarget: { campaignId: "c1", segment: "unread" } }, variables: defaultVariables(OFFER) } : CAMPAIGN }),
    );
    const update = vi.spyOn(api, "updateCampaign").mockReturnValue(ok({ doc: {} }));
    const user = userEvent.setup();
    renderCreate("/c/create?draft=d1");
    expect(await screen.findByRole("heading", { name: /Edit WhatsApp campaign/ })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: /Follow-up.*April launch/ })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("button", { name: /Didn't read/ })).toHaveAttribute("aria-pressed", "true");
    await user.click(screen.getByRole("button", { name: /Save draft/ }));
    await waitFor(() => expect(update).toHaveBeenCalledWith("w1", "d1", expect.objectContaining({ audience: { mode: "retarget", retarget: { campaignId: "c1", segment: "unread" } } })));
  });
});

describe("Campaigns list", () => {
  it("shows tabs with counts and rates", async () => {
    vi.spyOn(api, "listCampaigns").mockReturnValue(ok({ docs: [CAMPAIGN], counts: { COMPLETED: 1, DRAFT: 2 }, pagination: { totalDocs: 1, totalPages: 1 } }));
    render(
      <MemoryRouter>
        <CampaignsPage />
      </MemoryRouter>,
    );
    expect(await screen.findAllByText("April launch")).not.toHaveLength(0);
    expect(screen.getByRole("tab", { name: /All 3/ })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tab", { name: /Drafts 2/ })).toBeInTheDocument();
  });
});

describe("Campaign report", () => {
  const renderReport = () =>
    render(
      <MemoryRouter initialEntries={["/r/c1"]}>
        <Routes>
          <Route path="/r/:campaignId" element={<CampaignDetail />} />
          <Route path="*" element={<p>Edit page</p>} />
        </Routes>
      </MemoryRouter>,
    );

  beforeEach(() => {
    vi.spyOn(api, "analytics").mockReturnValue(
      ok({
        doc: {
          campaign: CAMPAIGN,
          byStatus: [],
          funnel: { sent: 1248, delivered: 1100, read: 780, replied: 120 },
          failureReasons: [
            { group: "invalid_number", label: "Not on WhatsApp", hint: "…", retryable: false, count: 24 },
            { group: "rate_limit", label: "Temporary failure", hint: "…", retryable: true, count: 11 },
          ],
          segments: { unread: 320, failed: 11, no_reply: 660 },
          cost: { rate: 0.78, currency: "INR", recipients: 1195, total: 932.1 },
        },
      }),
    );
    vi.spyOn(api, "recipients").mockReturnValue(
      ok({ docs: [{ id: "r1", name: "Arjun Patel", phone: "919800000000", status: "FAILED", error: "Not on WhatsApp", reason: { group: "invalid_number", label: "Not on WhatsApp", retryable: false }, createdAt: "2026-04-28T10:00:00.000Z" }], pagination: { totalDocs: 1, totalPages: 1 } }),
    );
  });

  it("shows the funnel, failure reasons and recipients", async () => {
    renderReport();
    expect(await screen.findByText("messages sent")).toBeInTheDocument();
    expect(screen.getAllByText("1,248").length).toBeGreaterThan(0);
    expect(screen.getByText("Temporary failure")).toBeInTheDocument();
    expect(screen.getByText("Won't retry")).toBeInTheDocument();
    expect(await screen.findByText("Arjun Patel")).toBeInTheDocument();
  });

  it("Retarget unread creates a draft and opens it", async () => {
    const retarget = vi.spyOn(api, "retarget").mockReturnValue(ok({ doc: { id: "d9", segmentCount: 320 } }));
    const user = userEvent.setup();
    renderReport();
    await user.click(await screen.findByRole("button", { name: /Retarget unread \(320\)/ }));
    await waitFor(() => expect(retarget).toHaveBeenCalledWith("w1", "c1", "unread"));
    expect(await screen.findByText("Edit page")).toBeInTheDocument();
  });

  it("Retry failures resends and shows the API's reason when there's nothing to retry", async () => {
    vi.spyOn(api, "resend").mockRejectedValue({ message: "No failed messages can be retried.", status: 400 });
    const user = userEvent.setup();
    renderReport();
    await user.click(await screen.findByRole("button", { name: /Retry failures \(11\)/ }));
    await waitFor(() => expect(snack).toHaveBeenCalledWith("No failed messages can be retried.", { variant: "error" }));
  });
});
