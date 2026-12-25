import { useAuthStore } from "@/stores";
import type { TMessage } from "../../types/message.type";
import { mediaSrc } from "../../utils/media.utils";
import { ChatImage } from "./media/ChatImage";

/** A photo: WhatsApp-size thumbnail (opens the full-screen viewer) and its caption. */
const ImageMessage = ({ message }: { message: TMessage }) => {
  const accountId = useAuthStore((state) => state.accountId);
  if (message.type !== "image") return null;

  const image = message.media?.image;
  const src = mediaSrc(accountId, image);
  const caption = image?.caption;
  if (!src) return null;

  return (
    <div className="w-fit max-w-full">
      <ChatImage src={src} caption={caption} at={String(message.createdAt)} />
      {caption && <p className="max-w-[min(330px,68vw)] px-1.5 pt-1.5 whitespace-pre-wrap [overflow-wrap:anywhere]">{caption}</p>}
    </div>
  );
};

export default ImageMessage;
