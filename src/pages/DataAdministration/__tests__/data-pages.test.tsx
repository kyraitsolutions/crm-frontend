import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useAccountAccessStore } from "@/stores/account-access.store";
import RecycleBin, { daysLeft } from "../recyclebin.page";
import Storage, { formatBytes } from "../storage.page";
import { recyclebinService } from "../services/recyclebin.service";
import { storageService } from "../services/storage.service";

// Settings › Data: Storage (real counts per module) and Recycle bin (restore / delete forever).

const { toastSuccess, toastApiError } = vi.hoisted(() => ({ toastSuccess: vi.fn(), toastApiError: vi.fn() }));
vi.mock("@/stores", async (orig) => ({
  ...(await orig<object>()),
  useAuthStore: (pick: (s: unknown) => unknown) => pick({ user: { email: "o@x.com", permissions: ["*"] }, accountId: "w1" }),
}));
vi.mock("@/services", async (orig) => ({
  ...(await orig<object>()),
  ToastMessageService: class {
    success = toastSuccess;
    error = vi.fn();
    apiError = toastApiError;
  },
}));

const inDays = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString();
const ITEMS = [
  { id: "a1", name: "Riya Shah", type: "conversation", deletedAt: inDays(-2), expiresAt: inDays(28) },
  { id: "b2", name: "Acme Ltd", type: "contact", deletedAt: inDays(-29), expiresAt: inDays(1) },
];

const at = (ui: React.ReactNode) => render(<MemoryRouter>{ui}</MemoryRouter>);

beforeEach(() => {
  toastSuccess.mockClear();
  toastApiError.mockClear();
  useAccountAccessStore.setState({ permissions: [] } as never);
});
afterEach(() => vi.restoreAllMocks());

describe("helpers", () => {
  it("formats sizes and days left", () => {
    expect(formatBytes(0)).toBe("0 KB");
    expect(formatBytes(1536)).toMatch(/1\.5 KB/);
    expect(daysLeft(new Date(10 * 86_400_000).toISOString(), 0)).toBe(10);
  });
});

describe("Storage", () => {
  it("shows totals and module counts from the API, and refresh recounts", async () => {
    const summary = vi.spyOn(storageService, "summary").mockResolvedValue({
      modules: [
        { key: "leads", label: "Leads", group: "CRM", count: 1200, approxBytes: 2_400_000 },
        { key: "messages", label: "Messages", group: "Inbox", count: 0, approxBytes: 0 },
      ],
      totals: { records: 1200, approxBytes: 2_400_000 },
      media: {
        kinds: [
          { key: "image", label: "Photos", count: 40, bytes: 8 * 1024 * 1024, withSize: 38 },
          { key: "document", label: "Documents", count: 5, bytes: 0, withSize: 0 },
        ],
        totals: { files: 45, bytes: 8 * 1024 * 1024 },
      },
      recycleBin: 3,
      updatedAt: new Date().toISOString(),
    });
    at(<Storage />);
    const crm = await screen.findByRole("list", { name: "CRM modules" });
    expect(within(crm).getByText("Leads")).toBeInTheDocument();
    expect(screen.getAllByText("1,200").length).toBeGreaterThan(0);
    expect(summary).toHaveBeenCalledWith("w1", false);
    const media = screen.getByRole("list", { name: "Media files by type" });
    expect(within(media).getByText("Photos")).toBeInTheDocument();
    expect(within(media).getByText("8.0 MB")).toBeInTheDocument();
    expect(screen.getByText(/7 older files have no recorded size/)).toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole("button", { name: /refresh/i }));
    await waitFor(() => expect(summary).toHaveBeenLastCalledWith("w1", true));
  });

  it("shows an error state when loading fails", async () => {
    vi.spyOn(storageService, "summary").mockRejectedValue(new Error("down"));
    at(<Storage />);
    expect(await screen.findByRole("alert")).toBeInTheDocument();
  });
});

describe("Recycle bin", () => {
  it("lists deleted records and restores one", async () => {
    const list = vi.spyOn(recyclebinService, "list").mockResolvedValue({ docs: ITEMS });
    const restore = vi.spyOn(recyclebinService, "restore").mockResolvedValue({ doc: { restored: 1 } });
    at(<RecycleBin />);
    expect(await screen.findByText("Riya Shah")).toBeInTheDocument();
    expect(screen.getByText("Acme Ltd")).toBeInTheDocument();
    list.mockResolvedValue({ docs: [ITEMS[1]] });
    await userEvent.setup().click(screen.getByRole("button", { name: "Restore Riya Shah" }));
    await waitFor(() => expect(restore).toHaveBeenCalledWith("w1", ["a1"]));
    expect(toastSuccess).toHaveBeenCalled();
  });

  it("asks before deleting selected records forever", async () => {
    vi.spyOn(recyclebinService, "list").mockResolvedValue({ docs: ITEMS });
    const remove = vi.spyOn(recyclebinService, "remove").mockResolvedValue({ doc: { deleted: 2 } });
    const user = userEvent.setup();
    at(<RecycleBin />);
    await screen.findByText("Riya Shah");
    await user.click(screen.getByLabelText("Select all"));
    await user.click(screen.getByRole("button", { name: /^delete forever$/i }));
    const dialog = await screen.findByRole("dialog");
    expect(remove).not.toHaveBeenCalled();
    await user.click(within(dialog).getByRole("button", { name: /delete forever/i }));
    await waitFor(() => expect(remove).toHaveBeenCalledWith("w1", ["a1", "b2"]));
  });

  it("lists deleted files with their type", async () => {
    vi.spyOn(recyclebinService, "list").mockResolvedValue({
      docs: [{ id: "m1", name: "storefront.png", type: "media", kind: "image", source: "upload", deletedAt: inDays(-1), expiresAt: inDays(29) }],
    });
    at(<RecycleBin />);
    expect(await screen.findByText("storefront.png")).toBeInTheDocument();
    expect(screen.getByText(/^Photo · deleted/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Restore storefront.png" })).toBeInTheDocument();
  });

  it("shows the empty state", async () => {
    vi.spyOn(recyclebinService, "list").mockResolvedValue({ docs: [] });
    at(<RecycleBin />);
    expect(await screen.findByText(/recycle bin is empty/i)).toBeInTheDocument();
  });
});
