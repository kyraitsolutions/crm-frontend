import type { CSSProperties, ReactNode } from "react";
import EmojiPicker, { EmojiStyle, Theme } from "emoji-picker-react";

import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useThemeMode } from "@/hooks/use-theme";

/**
 * Emoji picker anchored to the composer's Emoji button: opens above it, flips/shifts to stay on
 * screen, closes on outside click or Esc. Colours come from the Kyra tokens, so it follows
 * light and dark with the rest of the inbox.
 */

/** Same values for the picker's light and dark variables: the --ky-* tokens already switch. */
const tokenVars = (() => {
  const map: Record<string, string> = {
    "bg-color": "var(--ky-bg-surface)",
    "category-label-bg-color": "var(--ky-bg-surface)",
    "category-label-text-color": "var(--ky-text-secondary)",
    "text-color": "var(--ky-text)",
    "picker-border-color": "var(--ky-border)",
    "hover-bg-color": "var(--ky-bg-surface-sunken)",
    "focus-bg-color": "var(--ky-bg-surface-sunken)",
    "highlight-color": "var(--ky-brand-solid)",
    "category-icon-active-color": "var(--ky-brand-solid)",
    "search-input-bg-color": "var(--ky-bg-surface-sunken)",
    "search-input-bg-color-active": "var(--ky-bg-surface)",
    "search-input-text-color": "var(--ky-text)",
    "search-input-placeholder-color": "var(--ky-text-secondary)",
    "search-border-color": "var(--ky-border)",
    "search-border-color-active": "var(--ky-brand-solid)",
    "preview-border-color": "var(--ky-border)",
    "preview-text-color": "var(--ky-text-secondary)",
    "skin-tone-picker-menu-color": "var(--ky-bg-surface)",
    "emoji-variation-picker-bg-color": "var(--ky-bg-surface)",
  };
  const vars: Record<string, string> = {};
  for (const [name, value] of Object.entries(map)) {
    vars[`--epr-${name}`] = value;
    vars[`--epr-dark-${name}`] = value;
  }
  return vars as CSSProperties;
})();

interface EmojiPopoverProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelect: (emoji: string) => void;
  /** The Emoji button; becomes the trigger and the anchor. */
  children: ReactNode;
}

const EmojiPopover = ({ open, onOpenChange, onSelect, children }: EmojiPopoverProps) => {
  const { resolved } = useThemeMode();

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger asChild>{children}</PopoverTrigger>
      <PopoverContent
        side="top"
        align="start"
        sideOffset={8}
        collisionPadding={12}
        aria-label="Emoji"
        className="w-auto overflow-hidden rounded-2xl border-[var(--ky-border)] bg-[var(--ky-bg-surface)] p-0 shadow-xl"
        // Keep typing focus in the message box while picking several emoji.
        onOpenAutoFocus={(event) => event.preventDefault()}
      >
        <EmojiPicker
          theme={resolved === "dark" ? Theme.DARK : Theme.LIGHT}
          emojiStyle={EmojiStyle.NATIVE}
          lazyLoadEmojis
          autoFocusSearch={false}
          width={320}
          height={380}
          previewConfig={{ showPreview: false }}
          onEmojiClick={(emoji) => onSelect(emoji.emoji)}
          style={{ ...tokenVars, border: "none", borderRadius: 0 }}
        />
      </PopoverContent>
    </Popover>
  );
};

export default EmojiPopover;
