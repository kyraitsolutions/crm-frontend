import { useAuthStore } from "@/stores";
import type { TMessage } from "../../types/message.type";
import { mediaSrc } from "../../utils/media.utils";
import { ChatVideoThumb } from "./media/ChatVideoThumb";

/** A video: still with a play button and its length; plays in the full-screen viewer. */
const VideoMessage = ({ message }: { message: TMessage }) => {
  const accountId = useAuthStore((state) => state.accountId);
  if (message.type !== "video") return null;

  const video = message.media?.video as (typeof message.media.video & { caption?: string }) | undefined;
  const src = mediaSrc(accountId, video);
  if (!src) return null;

  return (
    <div className="w-fit max-w-full">
      <ChatVideoThumb src={src} caption={video?.caption} at={String(message.createdAt)} />
      {video?.caption && <p className="max-w-[min(330px,68vw)] px-1.5 pt-1.5 whitespace-pre-wrap [overflow-wrap:anywhere]">{video.caption}</p>}
    </div>
  );
};

export default VideoMessage;
