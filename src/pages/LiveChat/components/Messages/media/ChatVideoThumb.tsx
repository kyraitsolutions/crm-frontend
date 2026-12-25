import { Play, Video, VideoOff } from "lucide-react";
import { useState } from "react";

import { cn } from "@/lib/utils";
import { useAuthStore } from "@/stores";
import { useMediaViewer } from "../../../store/media-viewer.store";
import { useMessageStore } from "../../../store/message.store";
import { formatDuration, viewerItemsFromMessages, type TViewerItem } from "../../../utils/media.utils";

/**
 * A video in a chat bubble, like WhatsApp: its first frame as a still, a round play button and
 * the length at the bottom. Click plays it in the full-screen viewer.
 */

type Props = { src: string; caption?: string; at?: string; ratio?: number; className?: string };

export function ChatVideoThumb({ src, caption, at, ratio, className }: Props) {
  const [meta, setMeta] = useState<{ ratio: number; duration: number } | null>(null);
  const [failed, setFailed] = useState(false);
  const accountId = useAuthStore((s) => s.accountId);
  const show = useMediaViewer((s) => s.show);
  const shape = ratio ?? (meta ? Math.min(2, Math.max(0.75, meta.ratio)) : 16 / 9);

  const open = () => {
    const fallback: TViewerItem = { key: src, kind: "video", src, caption, at };
    show(viewerItemsFromMessages(useMessageStore.getState().messages, accountId), src, fallback);
  };

  if (failed) {
    return (
      <div className={cn("flex w-[min(330px,68vw)] flex-col items-center justify-center gap-1.5 rounded-md bg-[var(--ky-chat-card)] text-xs text-[var(--ky-chat-meta)]", className)} style={{ aspectRatio: shape }}>
        <VideoOff className="size-6" aria-hidden />
        Video not available
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={open}
      aria-label={caption ? `Play video: ${caption}` : "Play video"}
      className={cn(
        "group relative block w-[min(330px,68vw)] max-w-full overflow-hidden rounded-md bg-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ky-chat-link)]",
        className,
      )}
      style={{ aspectRatio: shape }}
    >
      {/* #t=0.1 makes browsers paint the first frame as the still. */}
      <video
        src={`${src}#t=0.1`}
        preload="metadata"
        muted
        playsInline
        tabIndex={-1}
        aria-hidden
        onLoadedMetadata={(e) => {
          const v = e.currentTarget;
          setMeta({ ratio: v.videoHeight ? v.videoWidth / v.videoHeight : 16 / 9, duration: v.duration });
        }}
        onError={() => setFailed(true)}
        className="pointer-events-none size-full object-cover"
      />
      <span className="absolute inset-0 grid place-items-center">
        <span className="grid size-12 place-items-center rounded-full bg-black/55 text-white backdrop-blur-sm transition-transform group-hover:scale-105">
          <Play className="ml-0.5 size-5 fill-current" aria-hidden />
        </span>
      </span>
      <span className="absolute inset-x-0 bottom-0 flex items-center gap-1 bg-gradient-to-t from-black/60 to-transparent px-2 pt-6 pb-1.5 text-[11px] font-medium text-white">
        <Video className="size-3.5" aria-hidden />
        {meta ? formatDuration(meta.duration) : ""}
      </span>
    </button>
  );
}
