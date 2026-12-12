import * as Popover from "@radix-ui/react-popover";
import { Command } from "cmdk";
import { Check, ChevronDown, Plus, Search } from "lucide-react";
import { forwardRef, useImperativeHandle, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from "react";

import { cn } from "@/lib/utils";

// Kyra dropdown: field-style trigger + popover list (Radix Popover + cmdk).
// More than SEARCH_THRESHOLD options → a search box filters the list; otherwise a plain list.
// Keyboard: ↓/Enter/Space open · ↑/↓ move · Enter picks · Esc closes · type to search.

export const SEARCH_THRESHOLD = 3;

export type TComboboxOption = {
  value: string;
  label: string;
  /** Shown before the label (flag, icon, avatar). */
  leading?: ReactNode;
  /** Muted text after the label (e.g. "+91"). */
  hint?: string;
  /** Extra words the search should match (e.g. calling code, ISO code). */
  keywords?: string[];
  disabled?: boolean;
};

type TProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "value" | "onChange"> & {
  options: readonly TComboboxOption[];
  value: string;
  onValueChange: (value: string) => void;
  placeholder?: string;
  searchPlaceholder?: string;
  emptyText?: string;
  invalid?: boolean;
  /** Force the search box on/off; default: on when options > SEARCH_THRESHOLD. */
  searchable?: boolean;
  /** Trigger shows only `leading` + `hint` (compact pickers, e.g. phone country "🇮🇳 +91"). */
  compact?: boolean;
  /** Popover width: the trigger's ("trigger") or a fixed class like "w-72". */
  contentClassName?: string;
  /** Lets the user keep what they typed when it isn't listed ("Use “Siliguri”"), e.g. towns missing from a city list. */
  allowCustom?: boolean;
};

export const KyraCombobox = forwardRef<HTMLButtonElement, TProps>(
  (
    {
      options,
      value,
      onValueChange,
      placeholder = "Select",
      searchPlaceholder = "Search…",
      emptyText = "No matches",
      invalid,
      searchable,
      compact,
      contentClassName,
      allowCustom,
      disabled,
      className,
      id,
      ...props
    },
    ref,
  ) => {
    const [open, setOpen] = useState(false);
    const [search, setSearch] = useState("");
    // The list is portalled to <body>, outside a page's `.dark` wrapper (sign-in screens
    // keep their own theme): copy the trigger's theme onto it when it opens.
    const [dark, setDark] = useState(false);
    const triggerRef = useRef<HTMLButtonElement>(null);
    useImperativeHandle(ref, () => triggerRef.current as HTMLButtonElement);
    const commandRef = useRef<HTMLDivElement>(null);
    const selected = options.find((option) => option.value === value);
    const withSearch = allowCustom || (searchable ?? options.length > SEARCH_THRESHOLD);
    // A value typed earlier that isn't in the list still shows as chosen.
    const shownLabel = selected?.label ?? (allowCustom && value ? value : undefined);
    const typed = search.trim().replace(/\s+/g, " ");
    const offerCustom = allowCustom && !!typed && !options.some((option) => option.label.toLowerCase() === typed.toLowerCase());
    const listId = id ? `${id}-listbox` : undefined;

    const pick = (next: string) => {
      onValueChange(next);
      setOpen(false);
    };

    return (
      <Popover.Root
        open={open}
        onOpenChange={(next) => {
          if (next) setDark(!!triggerRef.current?.closest(".dark"));
          else setSearch("");
          setOpen(next);
        }}
      >
        <Popover.Trigger asChild disabled={disabled}>
          <button
            ref={triggerRef}
            id={id}
            type="button"
            role="combobox"
            aria-expanded={open}
            aria-haspopup="listbox"
            aria-controls={open ? listId : undefined}
            aria-invalid={invalid || undefined}
            onKeyDown={(event) => {
              if (!open && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
                event.preventDefault();
                setDark(!!triggerRef.current?.closest(".dark"));
                setOpen(true);
              }
            }}
            className={cn(
              "flex h-11 w-full min-w-0 items-center gap-2 rounded-[10px] border border-ky-border-strong bg-ky-bg-surface px-2.5 text-left text-sm leading-5 outline-none transition-[border-color,box-shadow]",
              "focus-visible:border-ky-primary focus-visible:ring-[3px] focus-visible:ring-ky-ring data-[state=open]:border-ky-primary",
              "aria-invalid:border-ky-danger disabled:cursor-not-allowed disabled:opacity-60",
              className,
            )}
            {...props}
          >
            {selected?.leading && <span className="flex shrink-0 items-center">{selected.leading}</span>}
            {!compact && (
              <span className={cn("min-w-0 flex-1 truncate", shownLabel ? "text-ky-text" : "text-ky-text-secondary")}>{shownLabel ?? placeholder}</span>
            )}
            {compact && (selected ? selected.hint && <span className="text-ky-text">{selected.hint}</span> : <span className="text-ky-text-secondary">{placeholder}</span>)}
            <ChevronDown aria-hidden className={cn("size-4 shrink-0 text-ky-text-secondary transition-transform duration-200", open && "rotate-180")} />
          </button>
        </Popover.Trigger>

        <Popover.Portal>
          <Popover.Content
            align="start"
            sideOffset={6}
            collisionPadding={12}
            // No search box: focus the list itself so ↑/↓/Enter work straight away.
            onOpenAutoFocus={(event) => {
              if (withSearch) return;
              event.preventDefault();
              commandRef.current?.focus();
            }}
            className={cn(
              dark && "dark",
              "z-50 overflow-hidden rounded-xl border border-ky-border bg-ky-bg-surface-raised text-ky-text shadow-lg outline-none",
              "data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 data-[state=closed]:animate-out data-[state=closed]:fade-out-0",
              contentClassName ?? "w-[var(--radix-popover-trigger-width)] min-w-[12rem]",
            )}
          >
            <Command
              ref={commandRef}
              tabIndex={-1}
              // Matches label, value and keywords; cmdk ranks the best match first.
              filter={(itemValue, search, keywords) => {
                const query = search.trim().toLowerCase();
                if (!query) return 1;
                const haystack = [itemValue, ...(keywords ?? [])].join(" ").toLowerCase();
                if (haystack.startsWith(query)) return 1;
                return haystack.includes(query) ? 0.5 : 0;
              }}
              loop
              defaultValue={selected?.label}
              className="flex flex-col outline-none"
            >
              {withSearch && (
                <div className="flex items-center gap-2 border-b border-ky-border px-3">
                  <Search aria-hidden className="size-4 shrink-0 text-ky-text-secondary" />
                  <Command.Input
                    autoFocus
                    value={search}
                    onValueChange={setSearch}
                    placeholder={searchPlaceholder}
                    aria-label={searchPlaceholder}
                    className="h-10 w-full bg-transparent text-sm text-ky-text outline-none placeholder:text-ky-text-secondary"
                  />
                </div>
              )}
              <Command.List id={listId} className="max-h-64 overflow-y-auto overscroll-contain p-1 outline-none">
                {!offerCustom && <Command.Empty className="px-3 py-6 text-center text-sm text-ky-text-secondary">{emptyText}</Command.Empty>}
                {options.map((option) => {
                  const isSelected = option.value === value;
                  return (
                    <Command.Item
                      key={option.value}
                      value={option.label}
                      keywords={[option.value, ...(option.keywords ?? [])]}
                      disabled={option.disabled}
                      onSelect={() => pick(option.value)}
                      className={cn(
                        "flex cursor-pointer select-none items-center gap-2 rounded-lg px-2.5 py-2 text-sm leading-5 text-ky-text outline-none",
                        "data-[selected=true]:bg-ky-bg-surface-sunken data-[disabled=true]:cursor-not-allowed data-[disabled=true]:opacity-50",
                        isSelected && "font-medium text-ky-primary-hover",
                      )}
                    >
                      {option.leading && <span className="flex shrink-0 items-center">{option.leading}</span>}
                      <span className="min-w-0 flex-1 truncate">{option.label}</span>
                      {option.hint && <span className="shrink-0 text-xs text-ky-text-secondary">{option.hint}</span>}
                      <Check aria-hidden className={cn("size-4 shrink-0", isSelected ? "opacity-100" : "opacity-0")} />
                    </Command.Item>
                  );
                })}
                {/* Last, so a listed match stays the first choice. */}
                {offerCustom && (
                  <Command.Item
                    forceMount
                    value={`__custom__${typed}`}
                    onSelect={() => pick(typed)}
                    className="flex cursor-pointer select-none items-center gap-2 rounded-lg px-2.5 py-2 text-sm leading-5 text-ky-text outline-none data-[selected=true]:bg-ky-bg-surface-sunken"
                  >
                    <Plus aria-hidden className="size-4 shrink-0 text-ky-text-secondary" />
                    <span className="min-w-0 flex-1 truncate">Use “{typed}”</span>
                  </Command.Item>
                )}
              </Command.List>
            </Command>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
    );
  },
);
KyraCombobox.displayName = "KyraCombobox";
