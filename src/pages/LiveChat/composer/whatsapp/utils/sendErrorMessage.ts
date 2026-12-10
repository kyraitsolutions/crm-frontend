import type { ApiError } from "@/types";

/**
 * The line shown on a failed bubble ("Message not sent · …"). The server already sends a readable
 * message for WhatsApp, upload and validation failures; this covers what it can't (no connection,
 * timeouts) and hides raw technical text if any still slips through.
 */
const TECHNICAL = /ENOENT|EACCES|ECONN|ETIMEDOUT|spawn |\.exe\b|node_modules|[A-Z]:\\|Cannot read propert|is not a function|undefined|Internal server error|status code \d{3}/i;

export function sendErrorMessage(error: unknown): string {
  const err = (error ?? {}) as Partial<ApiError>;
  const status = Number(err.status ?? 0);
  const message = String(err.message ?? "").trim();

  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return "You're offline. Reconnect, then retry.";
  }
  if (status === 0) {
    return /timeout|exceeded/i.test(message)
      ? "Sending took too long. Check your connection and retry."
      : "Couldn't reach the server. Check your connection and retry.";
  }
  if (status === 413) return "This file is too large to send.";
  if (status === 429 && !message) return "Too many messages at once. Wait a moment and retry.";
  if (status === 403 && !message) return "You don't have permission to send messages here.";

  if (!message || TECHNICAL.test(message)) {
    return status >= 500 ? "Something went wrong on our side. Retry in a moment." : "Couldn't send this message. Retry.";
  }
  return message;
}
