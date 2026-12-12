import { Braces, ImagePlus, Link2, Loader2, Smile } from "lucide-react";
import { forwardRef, useEffect, useId, useRef, useState, type ComponentPropsWithoutRef } from "react";
import { FaGoogleDrive } from "react-icons/fa";

import { KyraButton } from "@/components/kyra";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import EmojiPopover from "@/pages/LiveChat/composer/whatsapp/components/composerActions/EmojiPopup";

import { INLINE_IMAGE_TYPES, isDriveUrl, normalizeLink } from "./inline-image";

export type TMergeTag = { tag: string; label: string };

/** Tags the email sender fills in for each recipient (see PERSONALIZATION_FALLBACKS on the server). */
export const MERGE_TAGS: TMergeTag[] = [
  { tag: "{{name}}", label: "Full name" },
  { tag: "{{firstName}}", label: "First name" },
  { tag: "{{lastName}}", label: "Last name" },
  { tag: "{{email}}", label: "Email address" },
  { tag: "{{organizationName}}", label: "Your company name" },
];

const FIELD =
  "h-10 w-full rounded-lg border border-[var(--ky-border)] bg-[var(--ky-bg-surface)] px-3 text-sm text-[var(--ky-text)] outline-none placeholder:text-[var(--ky-text-disabled)] focus:border-[var(--ky-brand-solid)] focus:ring-2 focus:ring-[var(--ky-ring)]";
const DIALOG = "border-[var(--ky-border)] bg-[var(--ky-bg-surface)] text-[var(--ky-text)] sm:max-w-md";

type TToolButtonProps = Omit<ComponentPropsWithoutRef<"button">, "type"> & { label: string; active?: boolean };

/** Small icon button for editor toolbars. Forwards its ref so menus and popovers can anchor to it. */
export const ToolButton = forwardRef<HTMLButtonElement, TToolButtonProps>(({ label, onClick, children, disabled, active, className, ...rest }, ref) => (
  <KyraButton
    ref={ref}
    type="button"
    variant="ghost"
    size="icon-sm"
    title={label}
    aria-label={label}
    aria-pressed={active}
    disabled={disabled}
    onClick={onClick}
    className={cn("size-8 text-[var(--ky-text-secondary)] hover:text-[var(--ky-text)]", active && "bg-[var(--ky-bg-surface-sunken)] text-[var(--ky-primary-text)]", className)}
    {...rest}
  >
    {children}
  </KyraButton>
));
ToolButton.displayName = "ToolButton";

/**
 * The Gmail-style insert buttons: emoji, picture, link, Google Drive link and merge tags.
 * The caller does the inserting, so the same row works in the compose window and page editors.
 */
export function InsertTools({
  onEmoji,
  onPicture,
  onLink,
  onDrive,
  onMergeTag,
  uploading,
  mergeTags = MERGE_TAGS,
  className,
}: {
  onEmoji: (emoji: string) => void;
  onPicture?: (file: File) => void;
  onLink: () => void;
  onDrive?: () => void;
  onMergeTag?: (tag: string) => void;
  uploading?: boolean;
  mergeTags?: TMergeTag[];
  className?: string;
}) {
  const [emojiOpen, setEmojiOpen] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  return (
    <div className={cn("flex items-center gap-0.5", className)}>
      <EmojiPopover open={emojiOpen} onOpenChange={setEmojiOpen} onSelect={onEmoji}>
        <ToolButton label="Insert emoji" active={emojiOpen}>
          <Smile aria-hidden />
        </ToolButton>
      </EmojiPopover>
      {onPicture && (
        <>
          <ToolButton label={uploading ? "Uploading picture…" : "Insert picture"} disabled={uploading} onClick={() => fileRef.current?.click()}>
            {uploading ? <Loader2 className="animate-spin" aria-hidden /> : <ImagePlus aria-hidden />}
          </ToolButton>
          <input
            ref={fileRef}
            type="file"
            accept={INLINE_IMAGE_TYPES.join(",")}
            hidden
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) onPicture(file);
            }}
          />
        </>
      )}
      <ToolButton label="Insert link" onClick={onLink}>
        <Link2 aria-hidden />
      </ToolButton>
      {onDrive && (
        <ToolButton label="Insert a Google Drive link" onClick={onDrive}>
          <FaGoogleDrive aria-hidden />
        </ToolButton>
      )}
      {onMergeTag && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <ToolButton label="Insert a personal field">
              <Braces aria-hidden />
            </ToolButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-60 border-[var(--ky-border)] bg-[var(--ky-bg-surface)] text-[var(--ky-text)]">
            <DropdownMenuLabel className="text-xs font-normal text-[var(--ky-text-secondary)]">Filled in for each recipient</DropdownMenuLabel>
            {mergeTags.map((m) => (
              <DropdownMenuItem key={m.tag} onSelect={() => onMergeTag(m.tag)} className="flex justify-between gap-3">
                <span>{m.label}</span>
                <code className="text-xs text-[var(--ky-text-secondary)]">{m.tag}</code>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </div>
  );
}

/** "Insert link": text to show and the address. Prefills the selected text. */
export function LinkDialog({ open, onOpenChange, initialText = "", onInsert }: { open: boolean; onOpenChange: (o: boolean) => void; initialText?: string; onInsert: (text: string, url: string) => void }) {
  const id = useId();
  const [text, setText] = useState(initialText);
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    if (open) {
      setText(initialText);
      setUrl("");
      setError("");
    }
  }, [open, initialText]);
  const submit = () => {
    const link = normalizeLink(url);
    if (!link) return setError("Enter a web address like kyracrm.com or an email address.");
    onInsert(text.trim() || url.trim(), link);
    onOpenChange(false);
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={DIALOG}>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <Link2 className="size-4 text-[var(--ky-primary-text)]" aria-hidden /> Insert link
          </DialogTitle>
          <DialogDescription>Readers see the text; clicking it opens the address.</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <label className="block space-y-1.5 text-sm" htmlFor={`${id}-t`}>
            <span className="font-medium">Text to show</span>
            <input id={`${id}-t`} value={text} onChange={(e) => setText(e.target.value)} placeholder="See our Christmas offers" className={FIELD} />
          </label>
          <label className="block space-y-1.5 text-sm" htmlFor={`${id}-u`}>
            <span className="font-medium">Web address or email</span>
            <input
              id={`${id}-u`}
              value={url}
              autoFocus
              onChange={(e) => {
                setUrl(e.target.value);
                setError("");
              }}
              placeholder="https://"
              aria-invalid={!!error}
              aria-describedby={error ? `${id}-e` : undefined}
              className={cn(FIELD, error && "border-[var(--ky-danger)]")}
            />
            {error && (
              <span id={`${id}-e`} className="block text-xs text-[var(--ky-danger)]">
                {error}
              </span>
            )}
          </label>
          <DialogFooter>
            <KyraButton type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              Cancel
            </KyraButton>
            <KyraButton type="submit" disabled={!url.trim()}>
              Insert link
            </KyraButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** "Insert from Google Drive": a shared Drive or Docs link shown as a file chip in the email. */
export function DriveDialog({ open, onOpenChange, onInsert }: { open: boolean; onOpenChange: (o: boolean) => void; onInsert: (name: string, url: string) => void }) {
  const id = useId();
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    if (open) {
      setName("");
      setUrl("");
      setError("");
    }
  }, [open]);
  const submit = () => {
    if (!isDriveUrl(url)) return setError("Paste a link that starts with https://drive.google.com or https://docs.google.com.");
    onInsert(name.trim() || "Shared file", url.trim());
    onOpenChange(false);
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={DIALOG}>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <FaGoogleDrive className="size-4 text-[var(--ky-primary-text)]" aria-hidden /> Insert from Google Drive
          </DialogTitle>
          <DialogDescription>
            In Drive, choose Share › General access › <strong>Anyone with the link</strong>, copy the link and paste it here. Large files are better as Drive links than attachments.
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <label className="block space-y-1.5 text-sm" htmlFor={`${id}-u`}>
            <span className="font-medium">Drive link</span>
            <input
              id={`${id}-u`}
              autoFocus
              value={url}
              onChange={(e) => {
                setUrl(e.target.value);
                setError("");
              }}
              placeholder="https://drive.google.com/file/d/…"
              aria-invalid={!!error}
              aria-describedby={error ? `${id}-e` : undefined}
              className={cn(FIELD, error && "border-[var(--ky-danger)]")}
            />
            {error && (
              <span id={`${id}-e`} className="block text-xs text-[var(--ky-danger)]">
                {error}
              </span>
            )}
          </label>
          <label className="block space-y-1.5 text-sm" htmlFor={`${id}-n`}>
            <span className="font-medium">File name</span>
            <input id={`${id}-n`} value={name} onChange={(e) => setName(e.target.value)} placeholder="Christmas price list.pdf" className={FIELD} />
          </label>
          <DialogFooter>
            <KyraButton type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              Cancel
            </KyraButton>
            <KyraButton type="submit" disabled={!url.trim()}>
              Insert link
            </KyraButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
