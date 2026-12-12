import {
  ArrowRight,
  Briefcase,
  Check,
  Loader2,
  Minimize2,
  PenLine,
  RefreshCcw,
  Smile,
  SpellCheck2,
  Sparkles,
  Wand2,
  X,
} from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { KyraButton } from "@/components/kyra";
import { cn } from "@/lib/utils";
import type { ApiError } from "@/types";
import { sanitizeHtml } from "@/utils/sanitize-html";
import { composeApi, type TAiAction } from "./compose.api";

// "Write with AI" (like Gmail's Help me write): describe the email, or polish what's written.
// The result is shown first; nothing replaces your text until you press Insert.

const REFINE: { action: TAiAction; label: string; icon: ReactNode }[] = [
  { action: "rewrite", label: "Rewrite", icon: <RefreshCcw aria-hidden /> },
  { action: "shorten", label: "Shorten", icon: <Minimize2 aria-hidden /> },
  { action: "elaborate", label: "Elaborate", icon: <PenLine aria-hidden /> },
  { action: "formal", label: "Formal", icon: <Briefcase aria-hidden /> },
  { action: "friendly", label: "Friendly", icon: <Smile aria-hidden /> },
  { action: "fix", label: "Fix grammar", icon: <SpellCheck2 aria-hidden /> },
];

const IDEAS = [
  "Follow up after yesterday's demo",
  "Share the quote and ask for a call",
  "Thank them for their time today",
];

type Props = {
  accountId: string;
  leadId?: string | null;
  subject: string;
  html: string;
  onInsert: (result: { subject: string; html: string }) => void;
  onClose: () => void;
};

export function AiAssist({
  accountId,
  leadId,
  subject,
  html,
  onInsert,
  onClose,
}: Props) {
  const hasText = !!html.replace(/<[^>]*>/g, "").trim();
  const [prompt, setPrompt] = useState("");
  const [busy, setBusy] = useState<TAiAction | null>(null);
  const [error, setError] = useState("");
  const [result, setResult] = useState<{
    subject: string;
    html: string;
    action: TAiAction;
  } | null>(null);
  const box = useRef<HTMLTextAreaElement>(null);

  useEffect(() => box.current?.focus(), []);

  const run = async (action: TAiAction) => {
    if (action === "write" && prompt.trim().length < 3) {
      setError("Describe the email you want, e.g. “follow up after the demo”.");
      box.current?.focus();
      return;
    }
    setBusy(action);
    setError("");
    try {
      const res = await composeApi.ai(accountId, {
        action,
        prompt: prompt.trim() || undefined,
        subject,
        html: action === "write" ? undefined : html,
        leadId,
      });
      const doc = res.data?.doc;
      if (doc?.html)
        setResult({ subject: doc.subject || subject, html: doc.html, action });
      else setError("AI didn't return anything. Try again.");
    } catch (e) {
      setError(
        (e as ApiError)?.message ||
          "AI couldn't write this right now. Try again.",
      );
    } finally {
      setBusy(null);
    }
  };

  return (
    <section
      aria-label="Write with AI"
      className="mx-3 mb-2 mt-2 overflow-hidden rounded-2xl border border-[color-mix(in_oklab,#7c3aed_35%,var(--ky-border))] bg-[color-mix(in_oklab,#7c3aed_6%,var(--ky-bg-surface))]"
    >
      <header className="flex items-center gap-2 px-3 pt-2.5">
        <span
          className="grid size-6 place-items-center rounded-lg bg-gradient-to-br from-[#7c3aed] to-[var(--ky-brand-solid)] text-white"
          aria-hidden
        >
          <Sparkles className="size-3.5" />
        </span>
        <p className="flex-1 text-sm font-medium text-[var(--ky-text)]">
          {result ? "Here's a draft" : "Write with AI"}
        </p>
        <button
          type="button"
          onClick={onClose}
          className="grid size-7 place-items-center rounded-lg text-[var(--ky-text-secondary)] outline-none hover:bg-[var(--ky-bg-surface-sunken)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]"
          aria-label="Close Write with AI"
        >
          <X className="size-4" aria-hidden />
        </button>
      </header>

      {result ? (
        <div className="px-3 pb-3 pt-2">
          <div className="max-h-56 overflow-y-auto rounded-xl border border-[var(--ky-border)] bg-[var(--ky-bg-surface)] px-3 py-2.5">
            {result.subject && (
              <p className="mb-2 text-sm">
                <span className="text-[var(--ky-text-secondary)]">
                  Subject:{" "}
                </span>
                <span className="font-medium text-[var(--ky-text)]">
                  {result.subject}
                </span>
              </p>
            )}
            <div
              className="ky-email-preview text-sm text-[var(--ky-text)]"
              dangerouslySetInnerHTML={{ __html: sanitizeHtml(result.html) }}
            />
          </div>
          <p className="mt-2 text-xs text-[var(--ky-text-secondary)]">
            AI can make mistakes. Check names, numbers and dates before sending.
          </p>
          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            <KyraButton size="sm" onClick={() => onInsert(result)}>
              <Check aria-hidden /> {hasText ? "Replace my text" : "Insert"}
            </KyraButton>
            <KyraButton
              size="sm"
              variant="secondary"
              loading={busy === result.action}
              onClick={() => void run(result.action)}
            >
              <RefreshCcw aria-hidden /> Try again
            </KyraButton>
            <KyraButton
              size="sm"
              variant="ghost"
              onClick={() => setResult(null)}
            >
              Back
            </KyraButton>
          </div>
        </div>
      ) : (
        <div className="px-3 pb-3 pt-2">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void run("write");
            }}
            className="flex items-end gap-2 rounded-xl border border-[var(--ky-border)] bg-[var(--ky-bg-surface)] p-1.5 pl-3 focus-within:border-[var(--ky-brand-solid)] focus-within:ring-2 focus-within:ring-[var(--ky-ring)]"
          >
            <textarea
              ref={box}
              value={prompt}
              rows={2}
              maxLength={1000}
              onChange={(e) => {
                setPrompt(e.target.value);
                setError("");
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  void run("write");
                }
              }}
              placeholder={
                hasText
                  ? "Describe changes, or pick a quick fix below"
                  : "e.g. Follow up after yesterday's demo and ask for a call this week"
              }
              aria-label="Describe the email"
              className="min-h-[2.5rem] flex-1 resize-none bg-transparent py-1 text-sm text-[var(--ky-text)] outline-none placeholder:text-[var(--ky-text-disabled)]"
            />
            <KyraButton
              type="submit"
              size="icon-sm"
              loading={busy === "write"}
              aria-label="Write it"
            >
              {busy !== "write" && <ArrowRight aria-hidden />}
            </KyraButton>
          </form>
          {error && (
            <p role="alert" className="mt-2 text-xs text-[var(--ky-danger)]">
              {error}
            </p>
          )}
          {hasText ? (
            <div
              className="mt-2.5 flex flex-wrap gap-1.5"
              aria-label="Improve what you wrote"
            >
              {REFINE.map((r) => (
                <button
                  key={r.action}
                  type="button"
                  disabled={!!busy}
                  onClick={() => void run(r.action)}
                  className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[var(--ky-border)] bg-[var(--ky-bg-surface)] px-3 text-xs font-medium text-[var(--ky-text)] outline-none transition-colors hover:border-[var(--ky-brand-solid)] hover:text-[var(--ky-primary-text)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)] disabled:opacity-50 [&_svg]:size-3.5"
                >
                  {busy === r.action ? (
                    <Loader2 className="animate-spin" aria-hidden />
                  ) : (
                    r.icon
                  )}
                  {r.label}
                </button>
              ))}
            </div>
          ) : (
            <div className="mt-2.5 flex flex-wrap gap-1.5" aria-label="Ideas">
              {IDEAS.map((idea) => (
                <button
                  key={idea}
                  type="button"
                  onClick={() => {
                    setPrompt(idea);
                    box.current?.focus();
                  }}
                  className={cn(
                    "inline-flex h-8 items-center gap-1.5 rounded-full bg-[var(--ky-bg-surface)] px-3 text-xs text-[var(--ky-text-secondary)] outline-none ring-1 ring-inset ring-[var(--ky-border)] hover:text-[var(--ky-text)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)] [&_svg]:size-3.5",
                  )}
                >
                  <Wand2 aria-hidden /> {idea}
                </button>
              ))}
            </div>
          )}
          {busy && busy !== "write" && (
            <span className="sr-only">Working…</span>
          )}
        </div>
      )}
    </section>
  );
}
