import { Sticker } from "lucide-react";
import { useState } from "react";

import { useAuthStore } from "@/stores";
import type { TMessage } from "../../types/message.type";
import { mediaSrc, type TMediaRef } from "../../utils/media.utils";

/** A sticker, like WhatsApp: 150px, no bubble behind it; animated stickers play. */
const StickerMessage = ({ message }: { message: TMessage }) => {
  const accountId = useAuthStore((state) => state.accountId);
  const [failed, setFailed] = useState(false);
  const sticker = (message as TMessage & { media?: { sticker?: TMediaRef } }).media?.sticker;
  const src = mediaSrc(accountId, sticker);

  if (!src || failed) {
    return (
      <span className="flex size-[150px] flex-col items-center justify-center gap-1 rounded-lg bg-[var(--ky-chat-card)] text-xs text-[var(--ky-chat-meta)]">
        <Sticker className="size-7" aria-hidden /> Sticker
      </span>
    );
  }
  return <img src={src} alt="Sticker" loading="lazy" draggable={false} onError={() => setFailed(true)} className="size-[150px] object-contain select-none" />;
};

export default StickerMessage;
