import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import type { CannedMessageMedia } from "../../../types/canned-message.type";
import { checkCannedFile, resolveMime } from "../../../utils/canned-media";
import CannedMediaUploader from "../CannedMediaUploader";

const presign = vi.fn();
const put = vi.fn();
vi.mock("@/services/media.service", () => ({ mediaService: { getMediaUploadPresignedUrl: (...a: unknown[]) => presign(...a) } }));
vi.mock("@/utils/s3-upload.utils", () => ({ uploadFileToS3WithPresignedUrl: (...a: unknown[]) => put(...a) }));

beforeAll(() => {
  URL.createObjectURL = vi.fn(() => "blob:local-preview");
  URL.revokeObjectURL = vi.fn();
});

const file = (name: string, type: string, size = 1000) => new File([new Uint8Array(size)], name, { type });

describe("saved reply media rules (WhatsApp)", () => {
  it("names types the way WhatsApp wants them", () => {
    expect(resolveMime({ name: "voice.m4a", type: "audio/x-m4a" })).toBe("audio/mp4");
    expect(resolveMime({ name: "note.amr", type: "" })).toBe("audio/amr");
    expect(resolveMime({ name: "photo.JPG", type: "image/jpeg" })).toBe("image/jpeg");
  });

  it("accepts what WhatsApp sends and explains what it doesn't", () => {
    expect(checkCannedFile("document", file("price list.pdf", "application/pdf"))).toEqual({ ok: true, mime: "application/pdf" });
    expect(checkCannedFile("audio", file("song.mp3", "audio/mpeg"))).toEqual({ ok: true, mime: "audio/mpeg" });
    const webm = checkCannedFile("video", file("clip.webm", "video/webm"));
    expect(webm.ok).toBe(false);
    expect(!webm.ok && webm.error).toMatch(/MP4, 3GP/);
    const big = checkCannedFile("image", file("huge.png", "image/png", 6 * 1024 * 1024));
    expect(!big.ok && big.error).toMatch(/up to 5 MB/);
    expect(checkCannedFile("image", file("sticker.webp", "image/webp")).ok).toBe(false);
  });
});

function Harness({ initial = null as CannedMessageMedia, type = "document" as const }) {
  const [media, setMedia] = useState<CannedMessageMedia>(initial);
  return (
    <>
      <CannedMediaUploader type={type} media={media} onChange={setMedia} />
      <output data-testid="media">{media?.url ?? "none"}</output>
    </>
  );
}

describe("saved reply uploader", () => {
  beforeEach(() => {
    presign.mockReset().mockResolvedValue({ data: { doc: { uploadUrl: "https://s3/put", fileUrl: "https://cdn/price.pdf", key: "k", contentType: "application/pdf" } } });
    put.mockReset().mockResolvedValue(undefined);
  });

  it("shows the file and asks before uploading", async () => {
    const user = userEvent.setup();
    const { container } = render(<Harness />);
    await user.upload(container.querySelector('input[type="file"]') as HTMLInputElement, file("price.pdf", "application/pdf"));

    expect(screen.getByText("Upload this document?")).toBeInTheDocument();
    expect(screen.getByTitle("Preview of price.pdf")).toBeInTheDocument(); // PDF pages inline
    expect(presign).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Yes, upload" }));
    expect(presign).toHaveBeenCalledWith(expect.objectContaining({ fileName: "price.pdf", mimeType: "application/pdf" }));
    expect(put).toHaveBeenCalledWith("https://s3/put", expect.any(File), expect.any(Function), "application/pdf");
    expect(await screen.findByTestId("media")).toHaveTextContent("https://cdn/price.pdf");
  });

  it("cancel keeps nothing", async () => {
    const user = userEvent.setup();
    const { container } = render(<Harness />);
    await user.upload(container.querySelector('input[type="file"]') as HTMLInputElement, file("price.pdf", "application/pdf"));
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(presign).not.toHaveBeenCalled();
    expect(screen.getByText(/click to choose/)).toBeInTheDocument();
  });

  it("refuses a format WhatsApp can't send, before uploading", async () => {
    const user = userEvent.setup({ applyAccept: false });
    const { container } = render(<Harness />);
    await user.upload(container.querySelector('input[type="file"]') as HTMLInputElement, file("archive.zip", "application/zip"));
    expect(screen.getByRole("alert")).toHaveTextContent(/WhatsApp can't send/);
    expect(screen.queryByText("Upload this document?")).not.toBeInTheDocument();
  });

  it("asks before removing an uploaded file", async () => {
    const user = userEvent.setup();
    render(<Harness initial={{ url: "https://cdn/menu.pdf", fileName: "menu.pdf", mimeType: "application/pdf", size: 2048 }} />);
    await user.click(screen.getByRole("button", { name: "Remove" }));
    expect(screen.getByText("Remove this document from the reply?")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Keep" }));
    expect(screen.getByTestId("media")).toHaveTextContent("https://cdn/menu.pdf");

    await user.click(screen.getByRole("button", { name: "Remove" }));
    await user.click(screen.getByRole("button", { name: "Remove" }));
    expect(screen.getByTestId("media")).toHaveTextContent("none");
  });
});
