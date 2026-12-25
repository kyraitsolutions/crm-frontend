import type { TMessage } from "../../types/message.type";

/** Emoji reactions under a bubble, like WhatsApp: a small pill hanging off the bottom edge. */
const MessageReactions = ({ reactions }: { reactions?: TMessage["reactions"] }) => {
  if (!reactions?.length) return null;
  return (
    <div
      className="relative z-10 -mb-3 mt-0.5 flex w-fit gap-0.5 rounded-full border border-[var(--ky-chat-border)] bg-[var(--ky-chat-pill)] px-1.5 py-0.5 text-sm leading-none shadow-[var(--ky-chat-shadow)]"
      aria-label={`Reactions: ${reactions.map((r) => r.emoji).join(" ")}`}
    >
      {reactions.map((r, i) => (
        <span key={`${r.emoji}-${i}`}>{r.emoji}</span>
      ))}
    </div>
  );
};

export default MessageReactions;
