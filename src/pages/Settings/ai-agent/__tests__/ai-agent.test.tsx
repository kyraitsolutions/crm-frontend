import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import AiAgentPage from "../AiAgentPage";
import { aiAgentStudioService } from "../services/ai-agent.service";
import { useAiAgentStudioStore } from "../store/ai-agent.store";

// Automation › AI agent studio: header state, section tabs, draft banner, skills toggle, test chat.

vi.mock("notistack", () => ({ enqueueSnackbar: vi.fn() }));
vi.mock("@/components/subscription/FeatureGate", () => ({ FeatureGate: ({ children }: { children: React.ReactNode }) => <>{children}</> }));
vi.mock("@/stores", async (orig) => {
  const state = { user: { email: "o@x.com" }, accountId: "w1" };
  return {
    ...(await orig<object>()),
    useAuthStore: (pick?: (s: unknown) => unknown) => (pick ? pick(state) : state),
  };
});

const CONFIG = {
  identity: { name: "Aria", website: "", greeting: "Hi there", description: "", industry: "", timezone: "" },
  groundRules: [],
  voice: { preset: "friendly", customInstructions: "", responseLength: "short", language: "auto", interactiveReplies: true },
  skills: [{ key: "faq", type: "faq", enabled: false, name: "Answer questions", whenToUse: "Questions", instructions: "", config: {} }],
  tools: [],
  knowledgeSourceIds: [],
  safety: {
    neverInventFacts: true,
    onHumanRequest: true,
    onUnknownInfo: true,
    onComplaint: true,
    onLowConfidence: false,
    lowConfidenceThreshold: 0.5,
    customerHandoffMessage: "",
  },
  legacyWhatsApp: null,
};

const ok = <T,>(doc: T) => ({ data: { doc } }) as never;

const mount = (live: boolean, knowledge: unknown[] = []) => {
  vi.spyOn(aiAgentStudioService, "getAgent").mockResolvedValue(
    ok({
      agent: { id: "a1", name: "Aria", status: live ? "live" : "draft", activeVersionId: live ? "v1" : null, draftVersionId: "v2" },
      draft: { id: "v2", version: 2, status: "draft", config: CONFIG },
      live: live ? { id: "v1", version: 1, status: "published" } : null,
    }),
  );
  vi.spyOn(aiAgentStudioService, "listVersions").mockResolvedValue(ok({ versions: [] }));
  vi.spyOn(aiAgentStudioService, "listKnowledge").mockResolvedValue(ok(knowledge));
  render(
    <MemoryRouter>
      <AiAgentPage />
    </MemoryRouter>,
  );
};

describe("AI agent studio", () => {
  beforeEach(() => useAiAgentStudioStore.setState({ activeTab: "identity", agent: null, loading: false }));
  afterEach(() => vi.restoreAllMocks());

  it("shows a live agent with the draft banner and Profile selected", async () => {
    mount(true);
    expect(await screen.findByRole("heading", { level: 1, name: "Aria" })).toBeInTheDocument();
    const [header] = screen.getAllByRole("banner");
    expect(within(header).getByText("Live")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Draft changes are not live yet");
    expect(screen.getByRole("tab", { name: "Profile" })).toHaveAttribute("aria-selected", "true");
  });

  it("hides the draft banner while the agent has never gone live", async () => {
    mount(false);
    await screen.findByRole("heading", { level: 1, name: "Aria" });
    expect(within(screen.getAllByRole("banner")[0]).getByText("Draft")).toBeInTheDocument();
    expect(screen.queryByText(/Draft changes are not live yet/)).not.toBeInTheDocument();
  });

  it("switches sections from the tab bar", async () => {
    const user = userEvent.setup();
    mount(true);
    await screen.findByRole("heading", { level: 1, name: "Aria" });
    await user.click(screen.getByRole("tab", { name: "Skills" }));
    expect(screen.getByRole("tab", { name: "Skills" })).toHaveAttribute("aria-selected", "true");
    expect(useAiAgentStudioStore.getState().activeTab).toBe("skills");
    expect(screen.getByRole("checkbox", { name: "Enable Answer questions" })).toHaveAttribute("aria-checked", "false");
  });

  it("toggles a skill and saves the draft", async () => {
    const user = userEvent.setup();
    const save = vi
      .spyOn(aiAgentStudioService, "updateDraft")
      .mockImplementation(async (_id, payload) => ok({ agent: null, draft: { id: "v2", version: 2, status: "draft", config: payload.config }, live: null }));
    mount(true);
    await screen.findByRole("heading", { level: 1, name: "Aria" });
    await user.click(screen.getByRole("tab", { name: "Skills" }));
    await user.click(screen.getByRole("checkbox", { name: "Enable Answer questions" }));
    await waitFor(() => expect(save).toHaveBeenCalled());
    expect(save.mock.calls[0][1].config.skills?.[0].enabled).toBe(true);
    await waitFor(() =>
      expect(screen.getByRole("checkbox", { name: "Enable Answer questions" })).toHaveAttribute("aria-checked", "true"),
    );
  });

  it("reviews a crawled website and turns one page off", async () => {
    const user = userEvent.setup();
    const site = { id: "k1", type: "url", status: "ready", title: "studionorth.example", uri: "https://studionorth.example/", documentCount: 2, chunkCount: 5 };
    vi.spyOn(aiAgentStudioService, "listKnowledgePages").mockResolvedValue(
      ok({
        source: site,
        documents: [
          { id: "d1", title: "Pricing", sourceUrl: "https://studionorth.example/pricing", status: "ready", chunkCount: 3, characters: 2400, included: true, pageNumber: 1 },
          { id: "d2", title: "Careers", sourceUrl: "https://studionorth.example/careers", status: "ready", chunkCount: 2, characters: 900, included: true, pageNumber: 2 },
        ],
      }),
    );
    const detail = vi.spyOn(aiAgentStudioService, "getKnowledgePage").mockResolvedValue(
      ok({ id: "d1", title: "Pricing", sourceUrl: "", included: true, chunkCount: 1, chunks: [{ index: 0, content: "Plans start at 499 a month." }] }),
    );
    const toggle = vi
      .spyOn(aiAgentStudioService, "setKnowledgePageIncluded")
      .mockResolvedValue(ok({ source: { ...site, chunkCount: 3, excludedPageKeys: ["https://studionorth.example/careers"] }, document: { id: "d2", included: false } }));
    mount(true, [site]);
    await screen.findByRole("heading", { level: 1, name: "Aria" });
    await user.click(screen.getByRole("tab", { name: "Knowledge" }));
    expect(screen.getByText(/2 pages read · 5 sections in use/)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Review content" }));
    const sheet = await screen.findByRole("dialog");
    await user.click(await within(sheet).findByRole("button", { name: /Pricing/ }));
    expect(detail).toHaveBeenCalledWith("w1", "k1", "d1");
    expect(await within(sheet).findByText("Plans start at 499 a month.")).toBeInTheDocument();

    await user.click(within(sheet).getByRole("switch", { name: "Use Careers in answers" }));
    expect(toggle).toHaveBeenCalledWith("w1", "k1", "d2", false);
    await waitFor(() => expect(within(sheet).getByRole("switch", { name: "Use Careers in answers" })).toHaveAttribute("aria-checked", "false"));
    expect(useAiAgentStudioStore.getState().knowledge[0].chunkCount).toBe(3);
  });

  it("opens and closes the test chat from the floating button", async () => {
    const user = userEvent.setup();
    mount(true);
    await screen.findByRole("heading", { level: 1, name: "Aria" });
    await user.click(screen.getByRole("button", { name: "Test agent" }));
    const dialog = screen.getByRole("dialog", { name: "Test your agent" });
    await user.click(within(dialog).getAllByRole("button", { name: "Close test chat" }).at(-1)!);
    expect(screen.queryByRole("dialog", { name: "Test your agent" })).not.toBeInTheDocument();
  });
});
