import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { chatflowService } from "@/pages/ChatFlows/services/chatflow.service";
import { useAccountAccessStore } from "@/stores/account-access.store";

import ChatbotBuilderPage from "../ChatbotBuilderPage";
import ChatbotsPage from "../ChatbotsPage";
import { CHATBOT_DEFAULTS, fromApi, installCode, readableOn, toPayload, validate } from "../chatbot-form";
import { chatbotApi } from "../chatbot.service";

// Chatbots: list (on / off, delete), builder (create → redirect, partial-safe save, validation, preview).

const { snack } = vi.hoisted(() => ({ snack: vi.fn() }));
vi.mock("notistack", () => ({ enqueueSnackbar: snack }));
vi.mock("@/components/subscription/FeatureGate", () => ({ FeatureGate: ({ children }: { children: React.ReactNode }) => <>{children}</> }));
vi.mock("@/stores", async (orig) => ({
  ...(await orig<object>()),
  useAuthStore: (pick: (s: unknown) => unknown) => pick({ user: { email: "o@x.com" }, accountId: "w1" }),
}));

const ok = <T,>(data: T) => Promise.resolve({ status: 200, message: "ok", data } as never);
const FLOWS = [
  { id: "f1", name: "Lead capture", status: "published" },
  { id: "f2", name: "Pricing questions", status: "draft" },
];
const BOT = {
  id: "b1",
  name: "Website help",
  description: "Answers delivery questions",
  status: true,
  flowId: "f2",
  theme: { backgroundColor: "#2563EB", userMessageColor: "#FFFFFF", messageColor: "#1F2937", typeface: "Inter", fontSize: 14, avatarUrl: "", showLauncher: true, launcherLabel: "Ask us", widgetPosition: "bottom-left" },
  config: { showBranding: true, enableBrandLabel: true, brandLabelText: "", autoOpenAfterSeconds: null, ratingAndFeedback: { rating: 5, feedback: "" } },
  conversation: { showWelcomeMessage: true, welcomeMessage: "Hello from the test bot" },
};

beforeEach(() => {
  snack.mockClear();
  useAccountAccessStore.setState({ permissions: ["*"] } as never);
  vi.spyOn(chatflowService, "getAllChatFlow").mockReturnValue(ok({ docs: FLOWS }));
});
afterEach(() => vi.restoreAllMocks());

function Where() {
  return <p data-testid="where">{useLocation().pathname}</p>;
}

describe("form helpers", () => {
  it("fills defaults for older chatbots and keeps 'never' for auto-open", () => {
    const form = fromApi({ name: "Old", theme: { backgroundColor: "#111111" }, config: { autoOpenAfterSeconds: null, enableBrandLabel: true, brandLabelText: "" } });
    expect(form.theme.typeface).toBe("Inter");
    expect(form.config.autoOpenAfterSeconds).toBeNull();
    expect(form.config.enableBrandLabel).toBe(false);
    expect(form.conversation.welcomeMessage).toBe(CHATBOT_DEFAULTS.conversation.welcomeMessage);
  });

  it("writes the main colour to both theme keys and detaches an empty flow", () => {
    const payload = toPayload({ ...CHATBOT_DEFAULTS, name: " Help ", theme: { ...CHATBOT_DEFAULTS.theme, backgroundColor: "#0D9488", userMessageColor: "#FFFFFF" } });
    expect(payload).toMatchObject({ name: "Help", flowId: null, theme: { brandColor: "#0D9488", backgroundColor: "#0D9488", contrastColor: "#FFFFFF" } });
  });

  it("checks name, colours, picture link and own brand text", () => {
    const errors = validate({
      ...CHATBOT_DEFAULTS,
      name: " ",
      theme: { ...CHATBOT_DEFAULTS.theme, backgroundColor: "#12", avatarUrl: "javascript:alert(1)" },
      config: { ...CHATBOT_DEFAULTS.config, showBranding: true, enableBrandLabel: true, brandLabelText: "" },
    });
    expect(Object.keys(errors).sort()).toEqual(["avatarUrl", "backgroundColor", "brandLabelText", "name"]);
  });

  it("checks tracking ids and saves them upper-case", () => {
    const form = { ...fromApi(null), name: "Bot" };
    const bad = validate({ ...form, config: { ...form.config, trackEvents: true, gtmId: "UA-1", ga4MeasurementId: "<x>" } });
    expect(bad.gtmId).toBeTruthy();
    expect(bad.ga4MeasurementId).toBeTruthy();
    const good = { ...form, config: { ...form.config, trackEvents: true, gtmId: " gtm-ab12cd3 ", ga4MeasurementId: "g-abc123def4" } };
    expect(validate(good).gtmId).toBeUndefined();
    const payload = toPayload(good) as { config: { gtmId: string; ga4MeasurementId: string } };
    expect(payload.config.gtmId).toBe("GTM-AB12CD3");
    expect(payload.config.ga4MeasurementId).toBe("G-ABC123DEF4");
  });

  it("picks readable text and builds install code", () => {
    expect(readableOn("#FFFFFF")).toBe("#111827");
    expect(readableOn("#111827")).toBe("#FFFFFF");
    const html = installCode("w1", "b1", "html");
    expect(html).toContain('accountId: "w1", chatbotId: "b1"');
    expect(html).toContain("chatbot-script.js");
  });
});

describe("Chatbots list", () => {
  const renderList = () =>
    render(
      <MemoryRouter>
        <ChatbotsPage />
      </MemoryRouter>,
    );

  it("shows chatbots with their flow and turns one off with only { status }", async () => {
    vi.spyOn(chatbotApi, "list").mockReturnValue(ok({ docs: [BOT, { ...BOT, id: "b2", name: "Support", status: false, flowId: "f1" }], counts: { total: 2, active: 1 } }));
    const update = vi.spyOn(chatbotApi, "update").mockReturnValue(ok({ docs: {} }));
    const user = userEvent.setup();
    renderList();

    expect(await screen.findByText("Website help")).toBeInTheDocument();
    expect(screen.getByText("2 chatbots · 1 on")).toBeInTheDocument();
    expect(await screen.findByText(/Pricing questions/)).toBeInTheDocument();
    expect(screen.getByText(/· draft/)).toBeInTheDocument();

    const card = screen.getByText("Website help").closest("li")!;
    await user.click(within(card).getByRole("switch"));
    expect(update).toHaveBeenCalledWith("w1", "b1", { status: false });
    await waitFor(() => expect(screen.getByText("2 chatbots · 0 on")).toBeInTheDocument());
  });

  it("asks before deleting and says what happens", async () => {
    vi.spyOn(chatbotApi, "list").mockReturnValue(ok({ docs: [BOT], counts: { total: 1, active: 1 } }));
    const remove = vi.spyOn(chatbotApi, "remove").mockReturnValue(ok({}));
    const user = userEvent.setup();
    renderList();

    await user.click(await screen.findByRole("button", { name: "Actions for Website help" }));
    await user.click(await screen.findByRole("menuitem", { name: /Delete/ }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText(/stops answering on your website/)).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: /Delete chatbot/ }));
    expect(remove).toHaveBeenCalledWith("w1", "b1");
    await waitFor(() => expect(screen.queryByText("Website help")).not.toBeInTheDocument());
  });

  it("shows the empty state with a create link", async () => {
    vi.spyOn(chatbotApi, "list").mockReturnValue(ok({ docs: [], counts: { total: 0, active: 0 } }));
    renderList();
    expect(await screen.findByText("No chatbots yet")).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: /New chatbot/ }).length).toBeGreaterThan(0);
  });
});

describe("Chatbot builder", () => {
  const renderBuilder = (path: string) =>
    render(
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/new" element={<ChatbotBuilderPage />} />
          <Route path="/b/:chatBotId" element={<ChatbotBuilderPage />} />
          <Route path="*" element={<Where />} />
        </Routes>
      </MemoryRouter>,
    );

  it("creates a chatbot: name required, then opens it", async () => {
    const create = vi.spyOn(chatbotApi, "create").mockReturnValue(ok({ docs: { id: "new1" } }));
    const user = userEvent.setup();
    renderBuilder("/new");

    expect(screen.queryByRole("link", { name: /Install/ })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Create chatbot/ }));
    expect(await screen.findByText("Give the chatbot a name.")).toBeInTheDocument();
    expect(create).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText("Name"), "Website help");
    // The preview follows the form.
    expect(within(screen.getByRole("figure", { name: "Chatbot preview" })).getByText("Website help")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Create chatbot/ }));
    await waitFor(() => expect(create).toHaveBeenCalledTimes(1));
    expect(create.mock.calls[0][1]).toMatchObject({ name: "Website help", status: true });
    expect(await screen.findByTestId("where")).toHaveTextContent("/chatbot/new1/builder");
  });

  it("loads a chatbot, warns about a draft flow, fixes the brand text field and saves", async () => {
    vi.spyOn(chatbotApi, "getOne").mockReturnValue(ok({ docs: BOT }));
    const update = vi.spyOn(chatbotApi, "update").mockImplementation((_a, _id, payload) => ok({ docs: { ...BOT, ...(payload as object) } }));
    const user = userEvent.setup();
    renderBuilder("/b/b1");

    expect(await screen.findByRole("heading", { name: "Website help" })).toBeInTheDocument();
    expect(await screen.findByText(/is a draft. Publish it in Chatflows/)).toBeInTheDocument();
    expect(screen.getByText("Add it to your website")).toBeInTheDocument();
    expect(within(screen.getByRole("figure", { name: "Chatbot preview" })).getByText("Hello from the test bot")).toBeInTheDocument();

    // Save is off until something changes.
    expect(screen.getByRole("button", { name: /Save changes/ })).toBeDisabled();

    // Own brand text: the field follows "Use your own text" (it used to follow "Powered by").
    const own = screen.getByRole("switch", { name: "Use your own text" });
    expect(screen.getByLabelText("Your text")).toBeDisabled();
    await user.click(own);
    expect(screen.getByLabelText("Your text")).toBeEnabled();
    await user.type(screen.getByLabelText("Your text"), "Chat by Aarohi");
    expect(within(screen.getByRole("figure", { name: "Chatbot preview" })).getByText("Chat by Aarohi")).toBeInTheDocument();

    expect(screen.getByText("Unsaved changes")).toBeInTheDocument();
    await user.click(screen.getAllByRole("button", { name: /Save changes/ })[0]);
    await waitFor(() => expect(update).toHaveBeenCalledTimes(1));
    expect(update.mock.calls[0][2]).toMatchObject({ config: { enableBrandLabel: true, brandLabelText: "Chat by Aarohi" }, flowId: "f2" });
    await waitFor(() => expect(screen.queryByText("Unsaved changes")).not.toBeInTheDocument());
  });

  it("is read-only without edit access", async () => {
    useAccountAccessStore.setState({ permissions: ["chatbots.view"] } as never);
    vi.spyOn(chatbotApi, "getOne").mockReturnValue(ok({ docs: BOT }));
    renderBuilder("/b/b1");
    expect(await screen.findByText(/Ask an admin for edit access/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Save changes/ })).not.toBeInTheDocument();
    expect(screen.getByLabelText("Name")).toBeDisabled();
  });

  it("shows not found for a missing chatbot", async () => {
    vi.spyOn(chatbotApi, "getOne").mockRejectedValue({ status: 404, message: "Chatbot not found" });
    renderBuilder("/b/zzz");
    expect(await screen.findByText("Chatbot not found")).toBeInTheDocument();
  });
});
