import * as Popover from "@radix-ui/react-popover";
import { useRef, useState, type FormEvent } from "react";
import { Check, Plus, Tag as TagIcon, X } from "lucide-react";

import { KyraButton, kyraInputClass } from "@/components/kyra";
import { cn } from "@/lib/utils";

// Tags on a lead, a contact or a chat: chips, and an "Add tag" button that opens a small editor.
// The editor sits in a portal and flips above the button when there's no room below, so it is
// never cut off by a card or the bottom of the screen. Changes are a draft until Save.

export interface TTag {
  label: string;
  /** Chats keep a colour per tag; lead and contact tags get a steady colour from their name. */
  color?: string;
}

interface TagsProps {
  tags: TTag[];
  /** Saves the whole list. Return false (or throw) to keep the editor open. */
  onSave?: (tags: TTag[]) => Promise<boolean | void> | boolean | void;
  canEdit?: boolean;
  /** Let people pick a colour for new tags (chat tags store one). */
  withColors?: boolean;
  /** Quick picks shown in the editor, e.g. Hot / Warm / Cold. */
  suggestions?: string[];
  /** Shown when there are no tags and the list can't be edited. Empty = show nothing. */
  emptyText?: string;
  className?: string;
}

export const TAG_COLORS = ["#ef4444", "#f97316", "#eab308", "#22c55e", "#14b8a6", "#3b82f6", "#6366f1", "#a855f7", "#ec4899", "#78716c"];
const COLOR_NAMES = ["Red", "Orange", "Yellow", "Green", "Teal", "Blue", "Indigo", "Purple", "Pink", "Stone"];
const MAX_TAGS = 20;
const MAX_LENGTH = 40;

/** The same tag name always gets the same dot colour. */
export function tagColor(label: string) {
  let hash = 0;
  for (const char of label.toLowerCase()) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return TAG_COLORS[hash % TAG_COLORS.length];
}

const cleanLabel = (value: string) => value.replace(/\s+/g, " ").trim().slice(0, MAX_LENGTH);
const sameLabel = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

function TagChip({ tag, onRemove, disabled }: { tag: TTag; onRemove?: () => void; disabled?: boolean }) {
  return (
    <span className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-[var(--ky-border)] bg-[var(--ky-bg-surface-sunken)] py-0.5 pl-2.5 pr-2.5 text-xs leading-5 text-[var(--ky-text)] has-[button]:pr-1">
      <span aria-hidden className="size-2 shrink-0 rounded-full" style={{ background: tag.color || tagColor(tag.label) }} />
      <span className="truncate">{tag.label}</span>
      {onRemove && (
        <button
          type="button"
          onClick={onRemove}
          disabled={disabled}
          aria-label={`Remove tag ${tag.label}`}
          className="grid size-5 shrink-0 place-items-center rounded-full text-[var(--ky-text-secondary)] outline-none transition-colors hover:bg-[var(--ky-border)] hover:text-[var(--ky-text)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]"
        >
          <X className="size-3" />
        </button>
      )}
    </span>
  );
}

const Tags = ({ tags, onSave, canEdit = true, withColors = false, suggestions = [], emptyText = "", className }: TagsProps) => {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<TTag[]>(tags);
  const [input, setInput] = useState("");
  const [color, setColor] = useState(TAG_COLORS[5]);
  const [saving, setSaving] = useState(false);
  const [dark, setDark] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const editable = canEdit && !!onSave;
  const typed = cleanLabel(input);
  const duplicate = !!typed && draft.some((tag) => sameLabel(tag.label, typed));
  const full = draft.length >= MAX_TAGS;
  const changed = draft.length !== tags.length || draft.some((tag, i) => tag.label !== tags[i]?.label || (tag.color ?? "") !== (tags[i]?.color ?? ""));
  const quickPicks = suggestions.filter((label) => !draft.some((tag) => sameLabel(tag.label, label)));

  const withTag = (list: TTag[], label: string) => {
    const value = cleanLabel(label);
    if (!value || list.length >= MAX_TAGS || list.some((tag) => sameLabel(tag.label, value))) return list;
    return [...list, withColors ? { label: value, color } : { label: value }];
  };

  const add = (event?: FormEvent) => {
    event?.preventDefault();
    // A comma-separated paste adds each one.
    const next = input.split(",").reduce(withTag, draft);
    if (next !== draft) setDraft(next);
    if (!duplicate) setInput("");
    inputRef.current?.focus();
  };

  const save = async () => {
    // A tag still in the box counts: people often type one and press Save straight away.
    const next = input.split(",").reduce(withTag, draft);
    setSaving(true);
    try {
      const result = await onSave?.(next);
      if (result !== false) setOpen(false);
    } catch {
      // The caller shows the error; keep the editor open so nothing typed is lost.
    } finally {
      setSaving(false);
    }
  };

  const onOpenChange = (next: boolean) => {
    if (next) {
      setDraft(tags);
      setInput("");
      setDark(!!triggerRef.current?.closest(".dark"));
    }
    setOpen(next);
  };

  if (!editable && !tags.length) return emptyText ? <p className={cn("text-sm text-[var(--ky-text-secondary)]", className)}>{emptyText}</p> : null;

  return (
    <div className={cn("flex min-w-0 flex-wrap items-center gap-1.5", className)}>
      {tags.length > 0 && (
        <ul aria-label="Tags" className="contents">
          {tags.map((tag) => (
            <li key={tag.label} className="min-w-0 max-w-full">
              <TagChip tag={tag} />
            </li>
          ))}
        </ul>
      )}

      {editable && (
        <Popover.Root open={open} onOpenChange={onOpenChange}>
          <Popover.Trigger asChild>
            <button
              ref={triggerRef}
              type="button"
              aria-label={tags.length ? "Edit tags" : "Add tag"}
              className="inline-flex h-6 items-center gap-1 rounded-full border border-dashed border-[var(--ky-border-strong)] px-2.5 text-xs font-medium text-[var(--ky-text-secondary)] outline-none transition-colors hover:border-[var(--ky-primary)] hover:text-[var(--ky-primary-text)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)] data-[state=open]:border-[var(--ky-primary)] data-[state=open]:text-[var(--ky-primary-text)]"
            >
              <Plus className="size-3.5" aria-hidden /> {tags.length ? "Tag" : "Add tag"}
            </button>
          </Popover.Trigger>

          <Popover.Portal>
            <Popover.Content
              side="bottom"
              align="start"
              sideOffset={6}
              collisionPadding={12}
              aria-label="Edit tags"
              onOpenAutoFocus={(event) => {
                event.preventDefault();
                inputRef.current?.focus();
              }}
              className={cn(
                dark && "dark",
                "z-50 flex w-[min(22rem,calc(100vw-24px))] flex-col overflow-y-auto rounded-2xl border border-[var(--ky-border)] bg-[var(--ky-bg-surface-raised)] p-4 text-[var(--ky-text)] shadow-[var(--ky-shadow-xl)] outline-none",
                "max-h-[var(--radix-popover-content-available-height)]",
                "data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 data-[state=closed]:animate-out data-[state=closed]:fade-out-0",
              )}
            >
              <div className="flex items-center gap-2">
                <span className="grid size-7 place-items-center rounded-lg bg-[var(--ky-primary-subtle)] text-[var(--ky-primary-text)]">
                  <TagIcon className="size-3.5" aria-hidden />
                </span>
                <p className="text-sm font-semibold">Tags</p>
                <span className="text-xs text-[var(--ky-text-secondary)]">
                  {draft.length}/{MAX_TAGS}
                </span>
                <Popover.Close aria-label="Close" className="ml-auto grid size-7 place-items-center rounded-lg text-[var(--ky-text-secondary)] outline-none hover:bg-[var(--ky-bg-surface-sunken)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]">
                  <X className="size-4" />
                </Popover.Close>
              </div>

              {draft.length ? (
                <ul aria-label="Tags on this record" className="mt-3 flex flex-wrap gap-1.5">
                  {draft.map((tag) => (
                    <li key={tag.label} className="min-w-0 max-w-full">
                      <TagChip tag={tag} disabled={saving} onRemove={() => setDraft((list) => list.filter((t) => t.label !== tag.label))} />
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 text-sm text-[var(--ky-text-secondary)]">No tags yet.</p>
              )}

              <form onSubmit={add} className="mt-4 flex gap-2">
                <label htmlFor="kyra-tag-input" className="sr-only">
                  New tag
                </label>
                <input
                  id="kyra-tag-input"
                  ref={inputRef}
                  value={input}
                  onChange={(event) => setInput(event.target.value)}
                  placeholder={full ? "Tag limit reached" : "Type a tag, press Enter"}
                  maxLength={MAX_LENGTH * 3}
                  disabled={full || saving}
                  aria-invalid={duplicate || undefined}
                  aria-describedby={duplicate ? "kyra-tag-hint" : undefined}
                  className={cn(kyraInputClass, "h-10 min-w-0 flex-1")}
                />
                <KyraButton type="submit" variant="secondary" size="icon-sm" className="size-10" disabled={!typed || duplicate || full || saving} aria-label="Add this tag">
                  <Plus />
                </KyraButton>
              </form>
              {duplicate && (
                <p id="kyra-tag-hint" className="mt-1.5 text-xs text-[var(--ky-text-secondary)]">
                  “{typed}” is already on the list.
                </p>
              )}

              {withColors && (
                <div className="mt-3">
                  <p className="text-xs font-medium text-[var(--ky-text-secondary)]">Colour for new tags</p>
                  <div role="radiogroup" aria-label="Colour for new tags" className="mt-1.5 flex flex-wrap gap-1.5">
                    {TAG_COLORS.map((value, i) => (
                      <button
                        key={value}
                        type="button"
                        role="radio"
                        aria-checked={color === value}
                        aria-label={COLOR_NAMES[i]}
                        onClick={() => setColor(value)}
                        className="grid size-7 place-items-center rounded-full outline-none ring-offset-2 ring-offset-[var(--ky-bg-surface-raised)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)] aria-checked:ring-2 aria-checked:ring-[var(--ky-text)]"
                        style={{ background: value }}
                      >
                        {color === value && <Check className="size-3.5 text-white" aria-hidden />}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {quickPicks.length > 0 && !full && (
                <div className="mt-3">
                  <p className="text-xs font-medium text-[var(--ky-text-secondary)]">Suggestions</p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {quickPicks.map((label) => (
                      <button
                        key={label}
                        type="button"
                        onClick={() => setDraft((list) => withTag(list, label))}
                        className="inline-flex h-6 items-center gap-1 rounded-full border border-[var(--ky-border)] px-2.5 text-xs text-[var(--ky-text)] outline-none transition-colors hover:bg-[var(--ky-bg-surface-sunken)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]"
                      >
                        <Plus className="size-3 text-[var(--ky-text-secondary)]" aria-hidden /> {label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="mt-4 flex justify-end gap-2 border-t border-[var(--ky-border)] pt-3">
                <Popover.Close asChild>
                  <KyraButton variant="secondary" size="sm" disabled={saving}>
                    Cancel
                  </KyraButton>
                </Popover.Close>
                <KyraButton size="sm" onClick={save} loading={saving} loadingText="Saving…" disabled={!changed && !typed}>
                  Save
                </KyraButton>
              </div>
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>
      )}
    </div>
  );
};

export default Tags;
