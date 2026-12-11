import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { MediaLibrary, checkUpload, docType, formatSize, previewMode } from "../components/MediaLibrary";
import { mediaLibraryApi, type TMediaItem } from "../services/storage.service";

// Storage › Media files: open a type, preview each kind of file, delete, upload (checked first).

const { toastSuccess, toastError, toastApiError } = vi.hoisted(() => ({ toastSuccess: vi.fn(), toastError: vi.fn(), toastApiError: vi.fn() }));
vi.mock("@/services", async (orig) => ({
  ...(await orig<object>()),
  ToastMessageService: class {
    success = toastSuccess;
    error = toastError;
    apiError = toastApiError;
  },
}));

const MEDIA = {
  kinds: [
    { key: "image", label: "Photos", count: 2, bytes: 3_000_000, withSize: 2 },
    { key: "video", label: "Videos", count: 1, bytes: 9_000_000, withSize: 1 },
    { key: "audio", label: "Voice notes & audio", count: 1, bytes: 40_000, withSize: 1 },
    { key: "document", label: "Documents", count: 2, bytes: 500_000, withSize: 2 },
    { key: "emailAttachment", label: "Email attachments", count: 0, bytes: 0, withSize: 0 },
  ],
  totals: { files: 6, bytes: 12_540_000 },
};
const at = "2026-12-10T10:00:00Z";
const file = (id: string, kind: TMediaItem["kind"], name: string, mimeType: string, extra: Partial<TMediaItem> = {}): TMediaItem => ({
  id,
  kind,
  name,
  mimeType,
  size: 120_000,
  createdAt: at,
  source: "upload",
  url: `https://s3.test/${name}`,
  ...extra,
});
const FILES: Record<string, TMediaItem[]> = {
  image: [file("up_1", "image", "shop.png", "image/png"), file("wa_2", "image", "Photo · 2026-12-10", "image/jpeg", { source: "whatsapp", direction: "received", url: undefined, proxyPath: "/whatsapp/account/w1/message/media/m9" })],
  video: [file("up_3", "video", "demo.mp4", "video/mp4")],
  audio: [file("wa_4", "audio", "Voice note", "audio/ogg", { source: "whatsapp", direction: "received" })],
  document: [file("up_5", "document", "price-list.pdf", "application/pdf"), file("up_6", "document", "quote.docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document")],
};

const renderLib = (canEdit = true, onChanged = vi.fn()) => render(<MediaLibrary accountId="w1" media={MEDIA} canEdit={canEdit} onChanged={onChanged} />);
const openKind = async (user: ReturnType<typeof userEvent.setup>, label: RegExp) => {
  await user.click(screen.getByRole("button", { name: label }));
  return screen.findByRole("list", { name: "Files" });
};

beforeEach(() => {
  toastSuccess.mockClear();
  toastError.mockClear();
  toastApiError.mockClear();
  vi.spyOn(mediaLibraryApi, "list").mockImplementation(async (_a, kind) => ({ docs: FILES[kind] ?? [], nextBefore: null }));
});
afterEach(() => vi.restoreAllMocks());

describe("helpers", () => {
  it("checks uploads before sending them", () => {
    expect(checkUpload({ name: "a.exe", size: 10 })).toMatchObject({ ok: false });
    expect(checkUpload({ name: "big.png", size: 6 * 1024 * 1024 })).toMatchObject({ ok: false, reason: expect.stringMatching(/too large/) });
    expect(checkUpload({ name: "empty.pdf", size: 0 })).toMatchObject({ ok: false });
    expect(checkUpload({ name: "Report.PDF", size: 1000 })).toEqual({ ok: true, mimeType: "application/pdf", kind: "document" });
    expect(checkUpload({ name: "note.m4a", size: 1000 })).toEqual({ ok: true, mimeType: "audio/mp4", kind: "audio" });
  });

  it("picks the preview for each type", () => {
    expect(previewMode(FILES.image[0])).toBe("image");
    expect(previewMode(FILES.video[0])).toBe("video");
    expect(previewMode(FILES.audio[0])).toBe("audio");
    expect(previewMode(FILES.document[0])).toBe("frame");
    expect(previewMode(FILES.document[1])).toBe("card");
    expect(docType(FILES.document[1]).label).toBe("Word document");
    expect([formatSize(null), formatSize(1536), formatSize(5 * 1024 * 1024), formatSize(2.5 * 1024 ** 3)]).toEqual(["Size unknown", "1.5 KB", "5.0 MB", "2.5 GB"]);
  });
});

describe("Media files", () => {
  it("opens a type to list its files and previews a photo", async () => {
    const user = userEvent.setup();
    renderLib();
    const list = await openKind(user, /photos/i);
    expect(within(list).getAllByRole("listitem")).toHaveLength(2);
    expect(within(list).getByText(/WhatsApp · received/)).toBeInTheDocument();
    await user.click(within(list).getByRole("button", { name: "View shop.png" }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByRole("img", { name: "shop.png" })).toHaveAttribute("src", "https://s3.test/shop.png");
  });

  it("plays videos and audio, shows PDFs inline and offers Open for Word files", async () => {
    const user = userEvent.setup();
    const { container } = renderLib();
    await user.click(within(await openKind(user, /videos/i)).getByRole("button", { name: "View demo.mp4" }));
    expect(container.ownerDocument.querySelector("video[controls]")).toHaveAttribute("src", "https://s3.test/demo.mp4");
    await user.keyboard("{Escape}");

    await user.click(within(await openKind(user, /voice notes/i)).getByRole("button", { name: "View Voice note" }));
    expect(container.ownerDocument.querySelector("audio[controls]")).toBeInTheDocument();
    await user.keyboard("{Escape}");

    const docs = await openKind(user, /documents/i);
    await user.click(within(docs).getByRole("button", { name: "View price-list.pdf" }));
    await screen.findByRole("dialog");
    expect(container.ownerDocument.querySelector('iframe[title="price-list.pdf"]')).toHaveAttribute("src", "https://s3.test/price-list.pdf");
    await user.keyboard("{Escape}");
    await user.click(within(docs).getByRole("button", { name: "View quote.docx" }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("Word document")).toBeInTheDocument();
    expect(within(dialog).getByRole("link", { name: /open \/ download/i })).toHaveAttribute("href", "https://s3.test/quote.docx");
  });

  it("shows 'unavailable' instead of a broken image when WhatsApp no longer serves a file", async () => {
    const user = userEvent.setup();
    const { container } = renderLib();
    const list = await openKind(user, /photos/i);
    const thumbs = list.querySelectorAll("img");
    fireEvent.error(thumbs[1]);
    expect(within(list).getByText("Preview unavailable")).toBeInTheDocument();
    await user.click(within(list).getByRole("button", { name: /View Photo/ }));
    fireEvent.error(container.ownerDocument.querySelector("[role=dialog] img")!);
    expect(await screen.findByText("This file is no longer available")).toBeInTheDocument();
    expect(screen.getByText(/WhatsApp keeps chat media for a limited time/)).toBeInTheDocument();
  });

  it("moves a file to the recycle bin by default, or deletes it forever", async () => {
    const user = userEvent.setup();
    const remove = vi.spyOn(mediaLibraryApi, "remove").mockResolvedValue({ removed: 1, bytes: 120_000, permanent: false });
    const onChanged = vi.fn();
    renderLib(true, onChanged);
    const list = await openKind(user, /photos/i);
    await user.click(within(list).getByRole("button", { name: "Delete shop.png" }));
    let dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText(/restore it for 30 days/)).toBeInTheDocument();
    expect(remove).not.toHaveBeenCalled();
    await user.click(within(dialog).getByRole("button", { name: /move to recycle bin/i }));
    await waitFor(() => expect(remove).toHaveBeenCalledWith("w1", "up_1", false));
    expect(toastSuccess).toHaveBeenCalledWith("shop.png moved to the recycle bin");
    expect(onChanged).toHaveBeenCalled();

    await user.click(within(await screen.findByRole("list", { name: "Files" })).getByRole("button", { name: "Delete shop.png" }));
    dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: "Delete forever" }));
    await waitFor(() => expect(remove).toHaveBeenLastCalledWith("w1", "up_1", true));
  });

  it("hides upload and delete without permission", async () => {
    const user = userEvent.setup();
    renderLib(false);
    const list = await openKind(user, /photos/i);
    expect(screen.queryByRole("button", { name: /upload files/i })).not.toBeInTheDocument();
    expect(within(list).queryByRole("button", { name: /delete/i })).not.toBeInTheDocument();
  });

  it("uploads a checked file, then the server verifies it; refuses other types before uploading", async () => {
    const user = userEvent.setup({ applyAccept: false });
    const uploadUrl = vi.spyOn(mediaLibraryApi, "uploadUrl").mockResolvedValue({ uploadUrl: "https://s3.test/put", key: "media-library/w1/u/a.pdf", contentType: "application/pdf", kind: "document", maxSize: 100 });
    const confirm = vi.spyOn(mediaLibraryApi, "confirm").mockResolvedValue(FILES.document[0]);
    const sent: { url?: string; type?: string } = {};
    class FakeXhr {
      upload = { onprogress: null as null | ((e: ProgressEvent) => void) };
      status = 200;
      onload: null | (() => void) = null;
      onerror: null | (() => void) = null;
      open(_m: string, url: string) {
        sent.url = url;
      }
      setRequestHeader(_k: string, v: string) {
        sent.type = v;
      }
      send() {
        setTimeout(() => this.onload?.(), 0);
      }
    }
    vi.stubGlobal("XMLHttpRequest", FakeXhr);
    const onChanged = vi.fn();
    renderLib(true, onChanged);
    const input = document.getElementById("media-upload") as HTMLInputElement;

    await user.upload(input, new File(["MZ"], "virus.exe", { type: "application/x-msdownload" }));
    expect(toastError).toHaveBeenCalledWith(expect.stringMatching(/can't be uploaded/));
    expect(uploadUrl).not.toHaveBeenCalled();

    await user.upload(input, new File(["%PDF-1.7"], "a.pdf", { type: "application/pdf" }));
    await waitFor(() => expect(confirm).toHaveBeenCalledWith("w1", "media-library/w1/u/a.pdf", "a.pdf"));
    expect(uploadUrl).toHaveBeenCalledWith("w1", { fileName: "a.pdf", mimeType: "application/pdf", fileSize: 8 });
    expect(sent).toEqual({ url: "https://s3.test/put", type: "application/pdf" });
    expect(onChanged).toHaveBeenCalled();
    vi.unstubAllGlobals();
  });
});
