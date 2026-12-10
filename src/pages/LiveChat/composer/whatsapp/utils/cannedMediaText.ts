/**
 * Where the text goes when a saved reply with media is used in a chat: the reply's own text
 * plus anything already typed (the "/shortcut" removed). WhatsApp audio has no caption, so for
 * audio the text stays in the message box to be sent on its own; other media carry it.
 */
export function cannedMediaText(type: string, typedWithoutShortcut: string, replyText: string) {
  const text = [typedWithoutShortcut.trim(), replyText.trim()].filter(Boolean).join("\n\n");
  return type === "audio" ? { caption: "", boxText: text } : { caption: text, boxText: "" };
}
