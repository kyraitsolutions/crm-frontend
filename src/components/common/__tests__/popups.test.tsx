import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import ConfirmModal from "@/components/confirm";
import { AlertDialog } from "@/components/common/AlertDialogPopup";
import { COOKIES_STORAGE } from "@/constants";
import NotificationProvider, { NOTIFICATION_PROMPT_SEEN } from "@/providers/NotificationProvider";
import { alertManager, useAlertStore } from "@/stores/alert.store";

describe("alert popup (alertManager)", () => {
  afterEach(() => act(() => useAlertStore.getState().closeAlert()));

  it("asks before something that can't be undone: red button, focus on Cancel, Esc cancels", async () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    render(<AlertDialog />);
    act(() => alertManager.show({ type: "warning", title: "Delete this job?", message: "It goes for good.", confirmText: "Delete job", onConfirm, onCancel }));

    const dialog = await screen.findByRole("alertdialog", { name: "Delete this job?" });
    expect(dialog).toHaveAccessibleDescription("It goes for good.");
    expect(within(dialog).getByRole("button", { name: "Delete job" }).className).toContain("ky-danger");
    await waitFor(() => expect(within(dialog).getByRole("button", { name: "Cancel" })).toHaveFocus());

    await userEvent.keyboard("{Escape}");
    expect(onCancel).toHaveBeenCalledOnce();
    expect(onConfirm).not.toHaveBeenCalled();
    expect(useAlertStore.getState().isOpen).toBe(false);
  });

  it("shows only OK when there's nothing to cancel", async () => {
    const onConfirm = vi.fn();
    render(<AlertDialog />);
    act(() => alertManager.show({ type: "success", title: "Saved", cancelText: "", confirmText: "OK", onConfirm }));
    const dialog = await screen.findByRole("alertdialog", { name: "Saved" });
    expect(within(dialog).queryByRole("button", { name: "Cancel" })).not.toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole("button", { name: "OK" }));
    expect(onConfirm).toHaveBeenCalledOnce();
  });
});

describe("ConfirmModal", () => {
  it("is a proper dialog that confirms or cancels", async () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    render(<ConfirmModal isOpen title="Pause this import?" description="The import waits." confirmText="Pause" tone="primary" onConfirm={onConfirm} onCancel={onCancel} />);
    const dialog = screen.getByRole("dialog", { name: "Pause this import?" });
    expect(dialog).toHaveAccessibleDescription("The import waits.");
    expect(within(dialog).queryByText(/activity log/)).not.toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole("button", { name: "Pause" }));
    expect(onConfirm).toHaveBeenCalledOnce();
    await userEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(onCancel).toHaveBeenCalled();
  });
});

describe("notifications prompt", () => {
  const permission = { value: "default" as NotificationPermission };
  const requestPermission = vi.fn(async () => "denied" as NotificationPermission);

  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    localStorage.clear();
    permission.value = "default";
    class FakeNotification {
      static get permission() {
        return permission.value;
      }
      static requestPermission = requestPermission;
    }
    vi.stubGlobal("Notification", FakeNotification);
    document.cookie = `${COOKIES_STORAGE.auth_token}=${encodeURIComponent(JSON.stringify("t"))}; path=/`;
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    document.cookie = `${COOKIES_STORAGE.auth_token}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/`;
  });

  const renderApp = (onDashboard: boolean) =>
    render(
      <NotificationProvider>
        <div {...(onDashboard ? { "data-kyra-app-shell": "" } : {})}>App</div>
      </NotificationProvider>,
    );

  it("waits for the dashboard, then asks in a corner card above the top bar", async () => {
    renderApp(true);
    expect(screen.queryByRole("dialog", { name: "Turn on notifications?" })).not.toBeInTheDocument();
    await act(async () => vi.advanceTimersByTime(1500));
    const card = screen.getByRole("dialog", { name: "Turn on notifications?" });
    expect(card.className).toContain("z-[60]");
    expect(card.className).toContain("bg-ky-bg-surface-raised");

    await userEvent.click(within(card).getByRole("button", { name: "Not now" }));
    expect(localStorage.getItem(NOTIFICATION_PROMPT_SEEN)).toBe("true");
    expect(screen.queryByRole("dialog", { name: "Turn on notifications?" })).not.toBeInTheDocument();
  });

  it("never shows off the dashboard, or once answered", async () => {
    const { unmount } = renderApp(false);
    await act(async () => vi.advanceTimersByTime(5000));
    expect(screen.queryByRole("dialog", { name: "Turn on notifications?" })).not.toBeInTheDocument();
    unmount();

    permission.value = "granted";
    renderApp(true);
    await act(async () => vi.advanceTimersByTime(5000));
    expect(screen.queryByRole("dialog", { name: "Turn on notifications?" })).not.toBeInTheDocument();
  });
});
