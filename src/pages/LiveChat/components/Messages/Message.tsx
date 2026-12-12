import type { TMessage } from "../../types/message.type";
import AudioMessage from "./AudioMessage";
import DocumentMessage from "./DocumentMessage";
import ImageMessage from "./ImageMessage";
import InteractiveMessage from "./InteractiveMessage";
import MessageReactions from "./MessageReactions";
import MessageWrapper from "./MessageWraper";
import QuestionMessage from "./QuestionMessage";
import TemplateMessage from "./TemplateMessage";
import TextMessage from "./TextMessage";
import VideoMessage from "./VideoMessage";

const Message = ({ message, onRetry }: { message: TMessage; onRetry?: () => Promise<void> }) => {
  const isIncoming = message.from === "user";

  const renderMessage = () => {
    switch (message.type) {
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

     

      default:
        return null;
    }
  };

  if (!message) return null;

  return (
    <MessageWrapper
      isIncoming={isIncoming}
      fromBot={message.from === "bot"}
      status={message?.status}
      timestamp={String(message?.createdAt)}
      error={message?.error}
      onRetry={onRetry}
    >
      {renderMessage()}
      <MessageReactions reactions={message?.reactions || []} />
    </MessageWrapper>
  );
};

export default Message;
