import WhatsAppComposer from "../composer/whatsapp/WhatsAppComposer";

/** The reply box for a channel. Only WhatsApp can send from the inbox today. */
const ChatMessagebox = ({ platform, onSendAndClose }: { platform?: string; onSendAndClose?: () => Promise<void> | void }) => {
  switch (platform) {
    case "whatsapp":
      return <WhatsAppComposer onSendAndClose={onSendAndClose} />;
    default:
      return null;
  }
};

export default ChatMessagebox;
