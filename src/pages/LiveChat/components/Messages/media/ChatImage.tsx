import { ImageOff } from "lucide-react";
import { useState } from "react";

import { cn } from "@/lib/utils";
import { useAuthStore } from "@/stores";
import { useMediaViewer } from "../../../store/media-viewer.store";
import { useMessageStore } from "../../../store/message.store";
import { viewerItemsFromMessages, type TViewerItem } from "../../../utils/media.utils";

/**
 * A photo in a chat bubble, sized like WhatsApp: at most 330px wide (less on phones), its own
 * shape kept between tall (3:4) and wide (2:1), cropped to fill. Click opens the full-screen
 * viewer, which steps through every photo and video of the chat.
 */

const MIN_RATIO = 0.75; // width / height: no taller than 3:4
const MAX_RATIO = 2; // no wider than 2:1

type Props = {
  src: string;
  alt?: string;
  caption?: string;
  at?: string;
  /** Fixed shape instead of the photo's own (carousel cards, template headers). */
  ratio?: number;
  className?: string;
};

export function ChatImage({ src, alt, caption, at, ratio, className }: Props) {
  const [natural, setNatural] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);
  const accountId = useAuthStore((s) => s.accountId);
  const show = useMediaViewer((s) => s.show);

  const shape = ratio ?? (natural ? Math.min(MAX_RATIO, Math.max(MIN_RATIO, natural)) : 4 / 3);

  const open = () => {
    const fallback: TViewerItem = { key: src, kind: "image", src, caption, at };
    show(viewerItemsFromMessages(useMessageStore.getState().messages, accountId), src, fallback);
  };

  if (failed) {
    return (
      <div
        className={cn("flex w-[min(330px,68vw)] flex-col items-center justify-center gap-1.5 rounded-md bg-[var(--ky-chat-card)] text-xs text-[var(--ky-chat-meta)]", className)}
        style={{ aspectRatio: shape }}
      >
        <ImageOff className="size-6" aria-hidden />
        Photo not available
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={open}
      aria-label={caption ? `Open photo: ${caption}` : "Open photo"}
      className={cn(
        "group relative block w-[min(330px,68vw)] max-w-full cursor-zoom-in overflow-hidden rounded-md bg-[var(--ky-chat-card)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ky-chat-link)]",
        className,
      )}
      style={{ aspectRatio: shape }}
    >
      {!natural && <span aria-hidden className="absolute inset-0 animate-pulse bg-[var(--ky-chat-card)]" />}
      <img
        src={src}
        alt={alt || caption || "Photo"}
        loading="lazy"
        decoding="async"
        draggable={false}
        onLoad={(e) => {
          const img = e.currentTarget;
          setNatural(img.naturalHeight ? img.naturalWidth / img.naturalHeight : 4 / 3);
        }}
        onError={() => setFailed(true)}
        className={cn("size-full object-cover transition-[opacity,transform] duration-200 group-hover:scale-[1.015]", natural ? "opacity-100" : "opacity-0")}
      />
    </button>
  );
}
