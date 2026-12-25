import { Smartphone } from "lucide-react";

/** A message type Kyra can't show yet (a poll, a deleted message…), like WhatsApp Web's notice. */
const UnsupportedMessage = () => (
  <p className="flex items-start gap-2 text-sm text-[var(--ky-chat-meta)] italic">
    <Smartphone className="mt-0.5 size-4 shrink-0" aria-hidden />
    This message can't be shown here. Open WhatsApp on the phone to see it.
  </p>
);

export default UnsupportedMessage;
