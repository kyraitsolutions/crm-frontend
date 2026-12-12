import { useCallback, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";

import { cn } from "@/lib/utils";

export type TSlidingTab<T extends string = string> = {
  value: T;
  label: ReactNode;
  /** Small number pill after the label (status counts). */
  count?: number | null;
  icon?: ReactNode;
};

type TProps<T extends string> = {
  items: readonly TSlidingTab<T>[];
  value: T;
  onChange: (value: T) => void;
  /** Accessible name of the group. */
  label: string;
  /** "tabs" = role tablist (filters); "nav" = in-page jump links (aria-current). */
  mode?: "tabs" | "nav";
  className?: string;
  /** Extra classes for each item button. */
  itemClassName?: string;
};

/**
 * A row of tabs whose highlight box slides to the selected one (Kyra "box shifting" motion).
 * The box is measured from the active button, so labels of any width work, and it follows
 * resizes and horizontal scrolling. Arrow keys move between tabs. Reduced motion: no slide.
 */
export function KyraSlidingTabs<T extends string>({ items, value, onChange, label, mode = "tabs", className, itemClassName }: TProps<T>) {
  const listRef = useRef<HTMLDivElement>(null);
  const buttons = useRef(new Map<string, HTMLButtonElement>());
  const [box, setBox] = useState<{ left: number; width: number } | null>(null);

  const measure = useCallback(() => {
    const el = buttons.current.get(value);
    if (!el) return setBox(null);
    setBox((prev) => (prev && prev.left === el.offsetLeft && prev.width === el.offsetWidth ? prev : { left: el.offsetLeft, width: el.offsetWidth }));
  }, [value]);

  useLayoutEffect(() => {
    measure();
    const list = listRef.current;
    if (!list || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(list);
    buttons.current.forEach((b) => observer.observe(b));
    return () => observer.disconnect();
  }, [measure, items]);

  // Keep the selected tab in view when the row scrolls sideways (phones).
  useLayoutEffect(() => {
    const el = buttons.current.get(value);
    const list = listRef.current;
    if (!el || !list || list.scrollWidth <= list.clientWidth) return;
    const left = el.offsetLeft - 16;
    const right = el.offsetLeft + el.offsetWidth + 16;
    if (left < list.scrollLeft) list.scrollTo({ left, behavior: "smooth" });
    else if (right > list.scrollLeft + list.clientWidth) list.scrollTo({ left: right - list.clientWidth, behavior: "smooth" });
  }, [value]);

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft" && e.key !== "Home" && e.key !== "End") return;
    const index = items.findIndex((i) => i.value === value);
    const last = items.length - 1;
    const next = e.key === "Home" ? 0 : e.key === "End" ? last : e.key === "ArrowRight" ? (index >= last ? 0 : index + 1) : index <= 0 ? last : index - 1;
    e.preventDefault();
    const target = items[next];
    if (!target) return;
    onChange(target.value);
    buttons.current.get(target.value)?.focus();
  };

  return (
    <div
      ref={listRef}
      role={mode === "tabs" ? "tablist" : undefined}
      aria-label={label}
      onKeyDown={onKeyDown}
      className={cn("relative -mx-1 flex min-w-0 items-center gap-1 overflow-x-auto px-1 py-0.5 [scrollbar-width:none]", className)}
    >
      <span
        aria-hidden
        data-testid="sliding-tab-box"
        className={cn(
          "pointer-events-none absolute inset-y-0.5 left-0 rounded-lg bg-[var(--ky-primary-subtle)] transition-[transform,width,opacity] duration-300 ease-[cubic-bezier(.2,.8,.2,1)] motion-reduce:transition-none",
          !box && "opacity-0",
        )}
        style={box ? { width: box.width, transform: `translateX(${box.left}px)` } : undefined}
      />
      {items.map((item) => {
        const selected = item.value === value;
        return (
          <button
            key={item.value}
            ref={(el) => {
              if (el) buttons.current.set(item.value, el);
              else buttons.current.delete(item.value);
            }}
            type="button"
            role={mode === "tabs" ? "tab" : undefined}
            aria-selected={mode === "tabs" ? selected : undefined}
            aria-current={mode === "nav" && selected ? "location" : undefined}
            tabIndex={mode === "tabs" && !selected ? -1 : 0}
            onClick={() => onChange(item.value)}
            className={cn(
              "relative z-10 inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-sm font-medium outline-none transition-colors duration-200 focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]",
              selected ? "text-[var(--ky-primary-text)]" : "text-[var(--ky-text-secondary)] hover:text-[var(--ky-text)]",
              itemClassName,
            )}
          >
            {item.icon}
            {item.label}
            {item.count !== undefined && (
              <span
                className={cn(
                  "grid h-5 min-w-5 place-items-center rounded-full px-1.5 text-[11px] font-medium tabular-nums transition-colors duration-200",
                  selected ? "bg-[var(--ky-bg-surface)] text-[var(--ky-primary-text)]" : "bg-[var(--ky-bg-surface-sunken)] text-[var(--ky-text-secondary)]",
                )}
              >
                {item.count ?? "–"}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
