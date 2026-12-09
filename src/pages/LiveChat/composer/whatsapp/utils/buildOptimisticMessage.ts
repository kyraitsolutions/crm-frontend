// import type { TMessage } from "@/pages/LiveChat/types/message.type";
import type { TMessage } from "@/pages/LiveChat/types/message.type";
import type { TOutgoingMessage } from "./buildOutgoingMessage";
import { getMessageType } from "./getMessageType";

type BuildOptimisticMessageProps = {
  accountId: string;
  conversationId: string;
  clientMessageId: string;
  outgoing: TOutgoingMessage;
};

export const buildOptimisticMessage = ({
  accountId,
  conversationId,
  clientMessageId,
  outgoing,
}: BuildOptimisticMessageProps) => {
  const base: Partial<TMessage> = {
    messageId: `${clientMessageId}`,
    clientMessageId,

    conversationId,
    accountId,

    from: "agent",

    type: getMessageType(outgoing) as any,

    platform: "whatsapp" as const,
    direction: "outbound" as const,

    // "pending" (clock) until WhatsApp accepts it; then "sent".
    status: "pending",
    createdAt: new Date(),
    updateAt: new Date(),
  };

  switch (outgoing.type) {
    case "text":
      return {
        ...base,
        body: {
          text: outgoing.payload.text,
        },
      };

    case "template":
      return {
        ...base,
        template: {
          ...outgoing.payload,
        },
      };

    case "media":
      switch (outgoing.payload.attachmentType) {
        case "image":
          return {
            ...base,

            media: {
              type: "image",

              image: {
                link:
                  outgoing.payload.link ||
                  (outgoing.payload.file
                    ? URL.createObjectURL(outgoing.payload.file)
                    : ""),
                caption: outgoing.payload.caption,
                mimetype:
                  outgoing.payload.mimeType || outgoing.payload.file?.type,
                size: outgoing.payload.size || outgoing.payload.file?.size,
              },
            },
          };

        case "video":
          return {
            ...base,

            media: {
              type: "video",

              video: {
                link:
                  outgoing.payload.link ||
                  (outgoing.payload.file
                    ? URL.createObjectURL(outgoing.payload.file)
                    : ""),
                caption: outgoing.payload.caption,
                mimetype:
                  outgoing.payload.mimeType || outgoing.payload.file?.type,
                size: outgoing.payload.size || outgoing.payload.file?.size,
              },
            },
          };

        case "audio":
          return {
            ...base,

            media: {
              type: "audio",
              audio: {
                link:
                  outgoing.payload.link ||
                  (outgoing.payload.file
                    ? URL.createObjectURL(outgoing.payload.file)
                    : ""),
                mimetype:
                  outgoing.payload.mimeType || outgoing.payload.file?.type,
                size: outgoing.payload.size || outgoing.payload.file?.size,
              },
            },
          };

        case "document":
          return {
            ...base,
            media: {
              type: "document",
              document: {
                link:
                  outgoing.payload.link ||
                  (outgoing.payload.file
                    ? URL.createObjectURL(outgoing.payload.file)
                    : ""),
                caption: outgoing.payload.caption,
                mimetype:
                  outgoing.payload.mimeType || outgoing.payload.file?.type,
                size: outgoing.payload.size || outgoing.payload.file?.size,
                filename: outgoing.payload.fileName,
              },
            },
          };
      }
  }
};
