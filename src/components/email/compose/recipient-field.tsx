import { CircleAlert, X } from "lucide-react";
import {
  useRef,
  useState,
  type ClipboardEvent,
  type KeyboardEvent,
  type ReactNode,
} from "react";

import { cn } from "@/lib/utils";
import { EMAIL_RE } from "./compose.api";
import type { TRecipient } from "./compose.store";

/** "Ananya Rao <ananya@x.com>, b@y.co; c@z.io" → recipients (invalid ones kept, marked later). */
export function parseRecipients(text: string): TRecipient[] {
  return text
    .split(/[,;\n]+/)
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const named = /^"?([^"<]*?)"?\s*<([^>]+)>$/.exec(part);
      if (named)
        return {
          name: named[1].trim() || undefined,
          email: named[2].trim().toLowerCase(),
        };
      return { email: part.replace(/^mailto:/i, "").toLowerCase() };
    });
}

export const isValidEmail = (email: string) => EMAIL_RE.test(email);

/** Adds without duplicates (by email). */
export function addRecipients(list: TRecipient[], more: TRecipient[]) {
  const out = [...list];
  for (const r of more)
    if (!out.some((x) => x.email.toLowerCase() === r.email.toLowerCase()))
      out.push(r);
  return out;
}

type Props = {
  id: string;
  label: string;
  value: TRecipient[];
  onChange: (next: TRecipient[]) => void;
  /** Right side of the row (e.g. "Cc  Bcc" toggles). */
  trailing?: ReactNode;
  autoFocus?: boolean;
  invalid?: boolean;
};

export function RecipientField({
  id,
  label,
  value,
  onChange,
  trailing,
  autoFocus,
  invalid,
}: Props) {
  const [text, setText] = useState("");
  const input = useRef<HTMLInputElement>(null);

  const commit = (raw = text) => {
    const parsed = parseRecipients(raw);
    if (parsed.length) onChange(addRecipients(value, parsed));
    setText("");
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (
      (e.key === "Enter" ||
        e.key === "," ||
        e.key === ";" ||
        e.key === "Tab") &&
      text.trim()
    ) {
      e.preventDefault();
      commit();
    } else if (e.key === "Backspace" && !text && value.length) {
      onChange(value.slice(0, -1));
    }
  };

  const onPaste = (e: ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData("text");
    if (/[,;\n]/.test(pasted)) {
      e.preventDefault();
      commit(`${text}${pasted}`);
    }
  };

  return (
    <div
      className={cn(
        "flex min-h-11 items-start gap-2 border-b border-[var(--ky-border)] px-4 py-1.5",
        invalid && "bg-[var(--ky-danger-bg)]",
      )}
      onClick={() => input.current?.focus()}
    >
      <label
        htmlFor={id}
        className="mt-1.5 w-10 shrink-0 text-sm text-[var(--ky-text-secondary)]"
      >
        {label}
      </label>
      <ul
        className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5"
        aria-label={`${label} recipients`}
      >
        {value.map((r) => {
          const ok = isValidEmail(r.email);
          return (
            <li
              key={r.email}
              className={cn(
                "inline-flex max-w-full items-center gap-1.5 rounded-full py-0.5 pl-1 pr-1.5 text-sm",
                ok
                  ? "bg-[var(--ky-bg-surface-sunken)] text-[var(--ky-text)]"
                  : "bg-[var(--ky-danger-bg)] text-[var(--ky-danger)] ring-1 ring-[var(--ky-danger)]",
              )}
              title={ok ? r.email : `${r.email} isn't a valid email address`}
            >
              <span
                className={cn(
                  "grid size-5 shrink-0 place-items-center rounded-full text-[10px] font-semibold uppercase",
                  ok
                    ? "bg-[var(--ky-primary-subtle)] text-[var(--ky-primary-text)]"
                    : "bg-transparent",
                )}
                aria-hidden
              >
                {ok ? (
                  (r.name || r.email).charAt(0)
                ) : (
                  <CircleAlert className="size-4" />
                )}
              </span>
              <span className="truncate">{r.name ? `${r.name}` : r.email}</span>
              {r.name && (
                <span className="hidden truncate text-xs text-[var(--ky-text-secondary)] sm:inline">
                  {r.email}
                </span>
              )}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onChange(value.filter((x) => x.email !== r.email));
                }}
                className="grid size-5 place-items-center rounded-full text-[var(--ky-text-secondary)] outline-none hover:bg-[var(--ky-border)] hover:text-[var(--ky-text)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]"
                aria-label={`Remove ${r.email}`}
              >
                <X className="size-3.5" aria-hidden />
              </button>
            </li>
          );
        })}
        <li className="min-w-[8rem] flex-1">
          <input
            ref={input}
            id={id}
            type="email"
            inputMode="email"
            autoComplete="off"
            multiple
            autoFocus={autoFocus}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={onKeyDown}
            onPaste={onPaste}
            onBlur={() => text.trim() && commit()}
            placeholder={value.length ? "" : "Add people by email"}
            className="h-8 w-full bg-transparent text-sm text-[var(--ky-text)] outline-none placeholder:text-[var(--ky-text-disabled)]"
          />
        </li>
      </ul>
      {trailing && (
        <div className="mt-1 flex shrink-0 items-center gap-1">{trailing}</div>
      )}
    </div>
  );
}
