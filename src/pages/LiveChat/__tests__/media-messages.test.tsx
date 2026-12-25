import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import Message from "../components/Messages/Message";
import { MediaViewer } from "../components/Messages/media/MediaViewer";
import { useMediaViewer } from "../store/media-viewer.store";
import { useMessageStore } from "../store/message.store";
import type { TMessage } from "../types/message.type";
import { formatBytes, formatDuration, viewerItemsFromMessages } from "../utils/media.utils";

// Inbox media like WhatsApp: photos as thumbnails that open a full-screen viewer, maps, contact
// cards, stickers without a bubble, and a notice for types Kyra can't show.

vi.mock("@/stores", async (orig) => ({
  ...(await orig<object>()),
  useAuthStore: (pick: (s: unknown) => unknown) => pick({ accountId: "a1" }),
}));

const base = { conversationId: "c1", accountId: "a1", status: "read", direction: "inbound", platform: "whatsapp", createdAt: "2026-12-25T10:00:00Z", updateAt: "2026-12-25T10:00:00Z" };
const msg = (extra: Record<string, unknown>) => ({ ...base, from: "user", ...extra }) as unknown as TMessage;

const photo1 = msg({ messageId: "m1", type: "image", media: { type: "image", image: { link: "https://cdn.test/one.jpg", caption: "Front door" } } });
const photo2 = msg({ messageId: "m2", type: "image", createdAt: "2026-12-25T10:05:00Z", media: { type: "image", image: { link: "https://cdn.test/two.jpg" } } });

describe("media messages", () => {
  beforeEach(() => {
    useMessageStore.setState({ messages: [photo1, photo2] });
    useMediaViewer.setState({ open: false, items: [], index: 0 });
  });

  it("opens a photo in the viewer and steps to the next one", async () => {
    render(
      <>
        <Message message={photo1} />
        <MediaViewer />
      </>,
    );
    expect(screen.getByText("Front door")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Open photo: Front door" }));
    const dialog = await screen.findByRole("dialog");
    expect(dialog).toHaveTextContent("1 of 2");
    expect(screen.getAllByRole("img", { name: "Front door" }).at(-1)).toHaveAttribute("src", "https://cdn.test/one.jpg");
    act(() => {
      fireEvent.keyDown(window, { key: "ArrowRight" });
    });
    expect(await screen.findByText("2 of 2")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("puts the time on a photo without a caption", () => {
    const { container } = render(<Message message={photo2} />);
    expect(container.querySelector(".bg-black\\/45")).not.toBeNull();
  });

  it("shows a location as a map that opens Google Maps", () => {
    render(<Message message={msg({ messageId: "m3", type: "location", location: { latitude: 28.5355, longitude: 77.391, name: "Kyra office", address: "Sector 62, Noida" } })} />);
    const link = screen.getByRole("link", { name: "Open Kyra office in Google Maps" });
    expect(link).toHaveAttribute("href", "https://www.google.com/maps/search/?api=1&query=28.5355,77.391");
    expect(screen.getByText("Sector 62, Noida")).toBeInTheDocument();
  });

  it("shows a shared contact with Call", () => {
    render(<Message message={msg({ messageId: "m4", type: "contact", contacts: [{ name: { formatted_name: "Asha Verma" }, phones: [{ phone: "+91 98100 00000" }] }] })} />);
    expect(screen.getByText("Asha Verma")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /call/i })).toHaveAttribute("href", "tel:+919810000000");
  });

  it("shows a sticker without a bubble and explains unknown types", () => {
    const { container } = render(<Message message={msg({ messageId: "m5", type: "sticker", media: { type: "sticker", sticker: { link: "https://cdn.test/s.webp" } } })} />);
    expect(screen.getByRole("img", { name: "Sticker" })).toBeInTheDocument();
    expect(container.querySelector(".rounded-lg.border")).toBeNull();
    render(<Message message={msg({ messageId: "m6", type: "unsupported" })} />);
    expect(screen.getByText(/can't be shown here/)).toBeInTheDocument();
  });

  it("formats sizes and durations, and lists the chat's media oldest first", () => {
    expect(formatBytes(1_258_291)).toBe("1.2 MB");
    expect(formatDuration(75)).toBe("1:15");
    expect(viewerItemsFromMessages([photo2, photo1], "a1").map((i) => i.key)).toEqual(["m1", "m2"]);
  });
});
