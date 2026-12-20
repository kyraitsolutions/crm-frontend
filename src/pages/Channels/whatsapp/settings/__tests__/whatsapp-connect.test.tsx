import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { Whatsapp } from "../../pages/WhatsAppPage";
import { activeWhatsAppLink, WHATSAPP_SETTINGS_BASE } from "../whatsapp-settings-nav";

const { perms, connect, getIntegration, toastError, toastSuccess } = vi.hoisted(() => ({
  perms: { list: ["whatsapp.view", "whatsapp.edit"] as string[] },
  connect: vi.fn(),
  getIntegration: vi.fn(),
  toastError: vi.fn(),
  toastSuccess: vi.fn(),
}));

vi.mock("@/stores", () => ({ useAuthStore: (pick: (s: { accountId: string }) => unknown) => pick({ accountId: "acc1" }) }));
vi.mock("@/stores/account-access.store", () => ({ useAccountAccessStore: (pick: (s: { permissions: string[] }) => unknown) => pick({ permissions: perms.list }) }));
vi.mock("@/stores/integration.store", () => ({ useIntegrationStore: (pick: (s: { getIntegration: typeof getIntegration }) => unknown) => pick({ getIntegration }) }));
vi.mock("../../store/whatsapp.store", () => ({ useWhatsAppStore: (pick: (s: { connect: typeof connect }) => unknown) => pick({ connect }) }));
vi.mock("@/services", async (orig) => ({ ...(await orig<object>()), ToastMessageService: class { success = toastSuccess; error = toastError; } }));

type TLoginCallback = (response: { authResponse?: { code?: string } | null }) => void;

const renderPage = () =>
  render(
    <MemoryRouter initialEntries={[WHATSAPP_SETTINGS_BASE]}>
      <Routes>
        <Route path={WHATSAPP_SETTINGS_BASE} element={<Whatsapp />} />
        <Route path={`${WHATSAPP_SETTINGS_BASE}/overview`} element={<p>Overview page</p>} />
      </Routes>
    </MemoryRouter>,
  );

beforeEach(() => {
  perms.list = ["whatsapp.view", "whatsapp.edit"];
  vi.clearAllMocks();
});
afterEach(() => {
  delete (window as unknown as { FB?: unknown }).FB;
});

describe("WhatsApp connect page (Number & connection · Not connected)", () => {
  it("is the Number & connection entry in the WhatsApp menu", () => {
    expect(activeWhatsAppLink(WHATSAPP_SETTINGS_BASE)?.id).toBe("number");
    expect(activeWhatsAppLink(`${WHATSAPP_SETTINGS_BASE}/`)?.id).toBe("number");
  });

  it("shows the not-connected card with a Connect button", () => {
    renderPage();
    expect(screen.getByRole("heading", { name: "Number & connection" })).toBeInTheDocument();
    expect(screen.getByText("WhatsApp isn't connected to this account")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /connect whatsapp/i })).toBeEnabled();
  });

  it("tells people without edit access to ask an admin, with no button", () => {
    perms.list = ["whatsapp.view"];
    renderPage();
    expect(screen.getByText(/ask an admin/i)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /connect whatsapp/i })).not.toBeInTheDocument();
  });

  it("explains when Meta's sign-in script is blocked", async () => {
    renderPage();
    await userEvent.click(screen.getByRole("button", { name: /connect whatsapp/i }));
    expect(toastError).toHaveBeenCalledWith(expect.stringMatching(/ad blocker/i));
    expect(connect).not.toHaveBeenCalled();
  });

  it("links the number with Meta's code, then opens Overview", async () => {
    let finish: TLoginCallback = () => undefined;
    const login = vi.fn((callback: TLoginCallback) => {
      finish = callback;
    });
    (window as unknown as { FB: unknown }).FB = { login };
    connect.mockResolvedValue({});
    renderPage();

    await userEvent.click(screen.getByRole("button", { name: /connect whatsapp/i }));
    expect(login).toHaveBeenCalledWith(expect.any(Function), expect.objectContaining({ response_type: "code" }));
    expect(screen.getByRole("button", { name: /connecting/i })).toBeDisabled();

    act(() => finish({ authResponse: { code: "meta-code" } }));
    expect(await screen.findByText("Overview page")).toBeInTheDocument();
    expect(connect).toHaveBeenCalledWith({ code: "meta-code", accountId: "acc1" });
    expect(getIntegration).toHaveBeenCalledWith("whatsapp", "acc1");
    expect(toastSuccess).toHaveBeenCalledWith("WhatsApp connected");
  });

  it("does nothing when Meta's window is closed, and shows API errors", async () => {
    let finish: TLoginCallback = () => undefined;
    (window as unknown as { FB: unknown }).FB = { login: (callback: TLoginCallback) => (finish = callback) };
    renderPage();

    await userEvent.click(screen.getByRole("button", { name: /connect whatsapp/i }));
    act(() => finish({ authResponse: null }));
    await waitFor(() => expect(screen.getByRole("button", { name: /connect whatsapp/i })).toBeEnabled());
    expect(connect).not.toHaveBeenCalled();

    connect.mockRejectedValue({ message: "This number is already connected to another workspace." });
    await userEvent.click(screen.getByRole("button", { name: /connect whatsapp/i }));
    act(() => finish({ authResponse: { code: "c2" } }));
    await waitFor(() => expect(toastError).toHaveBeenCalledWith("This number is already connected to another workspace."));
    expect(screen.getByRole("button", { name: /connect whatsapp/i })).toBeEnabled();
  });
});
