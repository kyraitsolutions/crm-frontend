import { Ban } from "lucide-react";
import type { TMessage } from "../../types/message.type";
import AudioMessage from "./AudioMessage";
import ContactMessage from "./ContactMessage";
import DocumentMessage from "./DocumentMessage";
import ImageMessage from "./ImageMessage";
import InteractiveMessage from "./InteractiveMessage";
import LocationMessage from "./LocationMessage";
import MessageReactions from "./MessageReactions";
import MessageWrapper from "./MessageWraper";
import QuestionMessage from "./QuestionMessage";
import StickerMessage from "./StickerMessage";
import TemplateMessage from "./TemplateMessage";
import TextMessage from "./TextMessage";
import UnsupportedMessage from "./UnsupportedMessage";
import VideoMessage from "./VideoMessage";

const REMOVED_LABEL: Record<string, string> = { image: "Photo", video: "Video", audio: "Voice note", document: "Document", sticker: "Sticker" };

type TMedia = { removedAt?: string; image?: { caption?: string }; video?: { caption?: string } };

/** How the bubble frames a message: photos, videos, maps and files get WhatsApp's thin frame. */
function layoutOf(message: TMessage, removed: boolean): { layout: "default" | "media" | "bare"; timeOverlay: boolean } {
  if (removed) return { layout: "default", timeOverlay: false };
  const media = (message as { media?: TMedia }).media;
  switch (message.type as string) {
    case "image":
      return { layout: "media", timeOverlay: !media?.image?.caption };
    case "video":
      return { layout: "media", timeOverlay: !media?.video?.caption };
    case "location":
    case "document":
    case "contact":
    case "contacts":
      return { layout: "media", timeOverlay: false };
    case "sticker":
      return { layout: "bare", timeOverlay: true };
    default:
      return { layout: "default", timeOverlay: false };
  }
}

const Message = ({ message, onRetry }: { message: TMessage; onRetry?: () => Promise<void> }) => {
  if (!message) return null;
  const isIncoming = message.from === "user";

  // A file deleted in Settings › Storage to free space: the message stays, without the file.
  const removed = Boolean((message as { media?: TMedia }).media?.removedAt);
  const { layout, timeOverlay } = layoutOf(message, removed);

  const renderMessage = () => {
    if (removed) {
      return (
        <p className="flex items-center gap-1.5 text-sm text-[var(--ky-chat-meta)] italic">
          <Ban className="size-3.5 shrink-0" aria-hidden />
          {REMOVED_LABEL[message.type] ?? "File"} removed to free up space
        </p>
      );
    }
    switch (message.type as string) {
      case "text":
        return <TextMessage message={message} />;
      case "template":
        return <TemplateMessage message={message} />;
      case "interactive":
        return <InteractiveMessage message={message} />;
      case "question":
        return <QuestionMessage message={message} />;
      case "image":
        return <ImageMessage message={message} />;
      case "video":
        return <VideoMessage message={message} />;
      case "audio":
        return <AudioMessage message={message} />;
      case "document":
        return <DocumentMessage message={message} />;
      case "location":
        return <LocationMessage message={message} />;
      case "contact":
      case "contacts":
        return <ContactMessage message={message} />;
      case "sticker":
        return <StickerMessage message={message} />;
      default:
        return <UnsupportedMessage />;
    }
  };

  return (
    <MessageWrapper
      isIncoming={isIncoming}
      fromBot={message.from === "bot"}
      status={message?.status}
      timestamp={String(message?.createdAt)}
      error={message?.error}
      onRetry={onRetry}
      layout={layout}
      timeOverlay={timeOverlay}
    >
      {renderMessage()}
      <MessageReactions reactions={message?.reactions || []} />
    </MessageWrapper>
  );
};

export default Message;
