import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useAccountAccessStore } from "@/stores/account-access.store";
import Webhook from "../Webhook";
import { sampleFor } from "../components/DeveloperGuide";
import { webhookService } from "../services/webhook.service";
import type { TWebhookToken } from "../types/webhook.type";

// Settings › Webhooks: several API tokens per workspace, pause / resume, show again after an
// email code, plan limit.

const auth = vi.hoisted(() => ({ permissions: ["*"] as string[] }));
const { toastSuccess, toastApiError } = vi.hoisted(() => ({ toastSuccess: vi.fn(), toastApiError: vi.fn() }));
vi.mock("@/stores", async (orig) => ({
  ...(await orig<object>()),
  useAuthStore: (pick: (s: unknown) => unknown) => pick({ user: { email: "o@x.com", permissions: auth.permissions }, accountId: "w1" }),
}));
vi.mock("@/services", async (orig) => ({
  ...(await orig<object>()),
  ToastMessageService: class {
    success = toastSuccess;
    error = vi.fn();
    apiError = toastApiError;
  },
}));

const token = (id: string, name: string, extra: Partial<TWebhookToken> = {}): TWebhookToken => ({
  id,
  name,
  tokenPrefix: `webhook_${id.padEnd(10, "0")}`,
  isActive: true,
  createdAt: "2026-12-01T10:00:00Z",
  lastUsedAt: null,
  ...extra,
});
const SITE = token("t1", "Website form", { lastUsedAt: new Date().toISOString() });
const ADS = token("t2", "Landing page", { description: "Google Ads" });

const renderPage = () =>
  render(
    <MemoryRouter>
      <Webhook />
    </MemoryRouter>,
  );

beforeEach(() => {
  auth.permissions = ["*"];
  toastSuccess.mockClear();
  toastApiError.mockClear();
  useAccountAccessStore.setState({ permissions: [] } as never);
  vi.spyOn(webhookService, "list").mockResolvedValue({ docs: [SITE, ADS], usage: { used: 2, limit: 5 }, revealUnlocked: false });
});
afterEach(() => vi.restoreAllMocks());

describe("Settings › Webhooks", () => {
  it("lists every token with its state and the plan usage", async () => {
    renderPage();
    const list = await screen.findByRole("list", { name: "API tokens" });
    const rows = within(list).getAllByRole("listitem");
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveTextContent("Website form");
    expect(rows[0]).toHaveTextContent("Active");
    expect(rows[0]).toHaveTextContent("webhook_t100000000…");
    expect(rows[1]).toHaveTextContent("Google Ads");
    expect(rows[1]).toHaveTextContent("Not used yet");
    expect(screen.getByRole("meter", { name: "Tokens used" })).toHaveAttribute("aria-valuenow", "2");
    expect(screen.getByText("2 of 5")).toBeInTheDocument();
  });

  it("creates a new token without stopping the others and shows it once to copy", async () => {
    const user = userEvent.setup();
    const NEW = token("t3", "Zapier");
    const create = vi.spyOn(webhookService, "create").mockResolvedValue({ doc: NEW, token: "webhook_full_secret_value" });
    renderPage();
    await user.click(await screen.findByRole("button", { name: "Create token" }));
    await user.click(screen.getByRole("button", { name: "Create token" }));
    expect(await screen.findByText(/Give the token a name/)).toBeInTheDocument();
    expect(create).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText(/Name/), "Zapier");
    await user.click(screen.getAllByRole("button", { name: "Create token" }).at(-1)!);
    await waitFor(() => expect(create).toHaveBeenCalledWith("w1", { name: "Zapier" }));

    expect(await screen.findByText("Zapier is ready")).toBeInTheDocument();
    expect(screen.getByTestId("token-secret")).toHaveTextContent("webhook_full_secret_value");
    await user.click(screen.getByRole("button", { name: "Done" }));

    const rows = within(screen.getByRole("list", { name: "API tokens" })).getAllByRole("listitem");
    expect(rows.map((r) => r.textContent)).toEqual([expect.stringContaining("Zapier"), expect.stringContaining("Website form"), expect.stringContaining("Landing page")]);
    expect(rows.every((r) => r.textContent?.includes("Active"))).toBe(true);
    expect(screen.getByText("3 of 5")).toBeInTheDocument();
    // The test box is filled with the new token.
    expect(screen.getByLabelText("API token")).toHaveValue("webhook_full_secret_value");
  });

  it("pauses and resumes a token, and puts it back if saving fails", async () => {
    const user = userEvent.setup();
    const update = vi.spyOn(webhookService, "update").mockResolvedValue({ doc: { ...SITE, isActive: false } });
    renderPage();
    await user.click(await screen.findByRole("button", { name: "Pause Website form" }));
    await waitFor(() => expect(update).toHaveBeenCalledWith("w1", "t1", { isActive: false }));
    const row = screen.getAllByRole("listitem")[0];
    expect(row).toHaveTextContent("Paused");
    // The other token is untouched.
    expect(screen.getAllByRole("listitem")[1]).toHaveTextContent("Active");

    update.mockRejectedValueOnce({ message: "Server down" });
    await user.click(screen.getByRole("button", { name: "Resume Website form" }));
    await waitFor(() => expect(toastApiError).toHaveBeenCalledWith("Server down"));
    expect(screen.getAllByRole("listitem")[0]).toHaveTextContent("Paused");
  });

  it("shows a token only after the code emailed to the user", async () => {
    const user = userEvent.setup();
    const reveal = vi
      .spyOn(webhookService, "reveal")
      .mockRejectedValueOnce({ message: "Enter the code", code: "REVEAL_CODE_REQUIRED" })
      .mockResolvedValueOnce({ doc: { token: "webhook_revealed", unlockedForSeconds: 600 } });
    const send = vi.spyOn(webhookService, "sendRevealCode").mockResolvedValue({ doc: { sentTo: "o•@x.com", expiresInSeconds: 600 } });
    renderPage();
    await user.click((await screen.findAllByRole("button", { name: "Show token" }))[0]);
    // Before sending, the dialog says which email gets the code: the user's own login email, masked.
    expect(await screen.findByText("o•••@x.com")).toBeInTheDocument();
    expect(screen.getByText(/the email you sign in with/)).toBeInTheDocument();
    await user.click(await screen.findByRole("button", { name: "Email me a code" }));
    expect(send).toHaveBeenCalledWith("w1");
    expect(await screen.findByText("o•@x.com")).toBeInTheDocument();
    await user.type(screen.getByLabelText("Digit 1"), "123456");
    await user.click(screen.getAllByRole("button", { name: "Show token" }).at(-1)!);
    await waitFor(() => expect(reveal).toHaveBeenLastCalledWith("w1", "t1", "123456"));
    expect(await screen.findByTestId("token-secret")).toHaveTextContent("webhook_revealed");
    expect(screen.getByRole("button", { name: "Copy token" })).toBeInTheDocument();
  });

  it("deletes a token after confirming", async () => {
    const user = userEvent.setup();
    const remove = vi.spyOn(webhookService, "remove").mockResolvedValue({ doc: { id: "t2" } });
    renderPage();
    await user.click(await screen.findByRole("button", { name: "Delete Landing page" }));
    await user.click(screen.getByRole("button", { name: "Delete token" }));
    await waitFor(() => expect(remove).toHaveBeenCalledWith("w1", "t2"));
    expect(within(screen.getByRole("list", { name: "API tokens" })).getAllByRole("listitem")).toHaveLength(1);
    expect(screen.getByText("1 of 5")).toBeInTheDocument();
  });

  it("stops new tokens at the plan limit and points to upgrading", async () => {
    vi.mocked(webhookService.list).mockResolvedValue({ docs: [SITE, ADS], usage: { used: 2, limit: 2 }, revealUnlocked: false });
    renderPage();
    expect(await screen.findByRole("button", { name: "Create token" })).toBeDisabled();
    expect(screen.getByRole("link", { name: "upgrade your plan" })).toHaveAttribute("href", "/dashboard/settings/subscription");
  });

  it("is read-only without webhooks.edit", async () => {
    auth.permissions = ["webhooks.view"];
    renderPage();
    await screen.findByRole("list", { name: "API tokens" });
    expect(screen.queryByRole("button", { name: /Create token|Show token|Pause|Delete/ })).not.toBeInTheDocument();
  });

  it("never puts a real token in the code samples", () => {
    for (const lang of ["curl", "fetch", "node", "html"] as const) {
      const code = sampleFor(lang, "https://api.example.com/api/webhook/w1/lead");
      expect(code).toContain("https://api.example.com/api/webhook/w1/lead");
      expect(code).not.toMatch(/webhook_[a-f0-9]{8}/);
    }
    expect(sampleFor("curl", "u")).toContain("Bearer YOUR_API_TOKEN");
  });
});
