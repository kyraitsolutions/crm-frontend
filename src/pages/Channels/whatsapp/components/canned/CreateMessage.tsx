import { ArrowLeft, FileText, Image as ImageIcon, Loader2, MessageSquareText, Mic, Save, Type, Video, type LucideIcon } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";

import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { ToastMessageService } from "@/services";
import { useAuthStore } from "@/stores";
import type { ApiError } from "@/types";
import { formatWhatsappMessage } from "@/utils/textFormat";
import { WHATSAPP_SETTINGS_BASE } from "../../settings/whatsapp-settings-nav";
import { WA_BUTTON, WA_CARD, WA_PRIMARY, WhatsAppPageHeader } from "../../settings/WhatsAppPageHeader";
import { whatsappCannedMessageService } from "../../services/whatsapp-canned.service";
import { useCannedMessageStore } from "../../store/canned-message.store";
import type { CannedMessageMedia, CannedMessageType } from "../../types/canned-message.type";
import { CannedMediaPreview } from "./CannedMediaPreview";
import CannedMediaUploader from "./CannedMediaUploader";

const TYPES: { id: CannedMessageType; label: string; icon: LucideIcon }[] = [
  { id: "text", label: "Text", icon: Type },
  { id: "image", label: "Image", icon: ImageIcon },
  { id: "video", label: "Video", icon: Video },
  { id: "audio", label: "Audio", icon: Mic },
  { id: "document", label: "Document", icon: FileText },
];

/** Same rule as the backend: lowercase, spaces → _, only a–z 0–9 _. */
export const toShortcut = (value: string) =>
  value
    .trim()
    .toLowerCase()
    .replace(/^\/+/, "")
    .replace(/\s+/g, "_")
    .replace(/[^a-z0-9_]/g, "");

const toast = new ToastMessageService();
const LIST = `${WHATSAPP_SETTINGS_BASE}/canned-messages`;
const FIELD =
  "w-full rounded-xl border border-[var(--ky-border)] bg-[var(--ky-bg-surface)] px-3.5 text-sm text-[var(--ky-text)] outline-none placeholder:text-[var(--ky-text-secondary)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]";

/** New and edit saved reply (…/canned-messages/create, …/canned-messages/:messageId/edit). */
const CreateMessage = () => {
  const { messageId } = useParams();
  const editing = Boolean(messageId);
  const navigate = useNavigate();
  const accountId = useAuthStore((state) => state.accountId);
  const { messages, fetchMessages, upsertMessage } = useCannedMessageStore((state) => state);

  const [name, setName] = useState("");
  const [shortcut, setShortcut] = useState("");
  const [shortcutTouched, setShortcutTouched] = useState(false);
  const [type, setType] = useState<CannedMessageType>("text");
  const [text, setText] = useState("");
  const [media, setMedia] = useState<CannedMessageMedia>(null);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [loaded, setLoaded] = useState(!editing);
  const [missing, setMissing] = useState(false);

  // Edit: fill the form from the list (loading it first when opened directly).
  useEffect(() => {
    if (!editing || !accountId || loaded) return;
    const found = messages.find((m) => m.id === messageId);
    if (found) {
      setName(found.name);
      setShortcut(found.shortcut);
      setShortcutTouched(true);
      setType(found.type);
      setText(found.text ?? "");
      setMedia(found.media ?? null);
      setLoaded(true);
      return;
    }
    void fetchMessages(String(accountId), { force: true }).then(() => {
      if (!useCannedMessageStore.getState().messages.some((m) => m.id === messageId)) {
        setMissing(true);
        setLoaded(true);
      }
    });
  }, [editing, accountId, messageId, messages, fetchMessages, loaded]);

  const effectiveShortcut = shortcutTouched ? toShortcut(shortcut) : toShortcut(name);
  const isText = type === "text";
  const maxText = isText ? 4096 : 1024;
  const clash = useMemo(() => messages.some((m) => m.id !== messageId && m.shortcut === effectiveShortcut), [messages, messageId, effectiveShortcut]);

  const problem = !name.trim()
    ? "Give the reply a name"
    : !effectiveShortcut
      ? "The shortcut needs at least one letter or number"
      : clash
        ? `/${effectiveShortcut} is already used by another reply`
        : isText && !text.trim()
          ? "Write the message"
          : !isText && !media?.url
            ? `Upload the ${type === "audio" ? "audio file" : type}`
            : text.length > maxText
              ? `Keep the ${isText ? "message" : "caption"} under ${maxText} characters`
              : null;

  const save = async () => {
    if (!accountId || problem) return;
    setSubmitting(true);
    try {
      const payload = { name: name.trim(), shortcut: effectiveShortcut, type, text: type === "audio" ? "" : text.trim(), media: isText ? null : media };
      const response = editing ? await whatsappCannedMessageService.update(String(accountId), String(messageId), payload) : await whatsappCannedMessageService.create(String(accountId), payload);
      if (response.data?.doc) upsertMessage(response.data.doc);
      toast.success(editing ? "Saved reply updated" : "Saved reply created");
      navigate(LIST);
    } catch (error) {
      toast.apiError((error as ApiError).message || "Couldn't save the reply");
    } finally {
      setSubmitting(false);
    }
  };

  if (!loaded) {
    return (
      <div className="mx-auto max-w-6xl space-y-4" aria-busy="true">
        <Skeleton className="h-16 rounded-2xl" />
        <Skeleton className="h-96 rounded-2xl" />
      </div>
    );
  }

  if (missing) {
    return (
      <div className="mx-auto max-w-6xl">
        <p className="rounded-2xl border border-dashed border-[var(--ky-border)] px-6 py-10 text-center text-sm text-[var(--ky-text-secondary)]">
          This saved reply doesn't exist any more.{" "}
          <Link to={LIST} className="font-medium text-[var(--ky-primary-text)] hover:underline">
            Back to saved replies
          </Link>
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl">
      <WhatsAppPageHeader
        icon={MessageSquareText}
        title={editing ? "Edit saved reply" : "New saved reply"}
        description="Agents insert it in a chat by typing / and the shortcut."
        actions={
          <Link to={LIST} className={WA_BUTTON}>
            <ArrowLeft className="size-4" aria-hidden /> Saved replies
          </Link>
        }
      />

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
        <form
          className={cn(WA_CARD, "space-y-6 p-5 sm:p-6")}
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="text-sm font-medium text-[var(--ky-text)]">Name</span>
              <input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder="e.g. Order confirmation" className={cn(FIELD, "mt-1.5 h-10")} />
              <span className="mt-1 block text-xs text-[var(--ky-text-secondary)]">For your team; customers don't see it.</span>
            </label>
            <label className="block">
              <span className="text-sm font-medium text-[var(--ky-text)]">Shortcut</span>
              <span className="relative mt-1.5 block">
                <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-[var(--ky-text-secondary)]">/</span>
                <input
                  value={effectiveShortcut}
                  onChange={(e) => {
                    setShortcutTouched(true);
                    setShortcut(e.target.value);
                  }}
                  maxLength={40}
                  aria-invalid={clash}
                  placeholder="order_confirmation"
                  className={cn(FIELD, "h-10 pl-6", clash && "border-[var(--ky-danger)]")}
                />
              </span>
              <span className={cn("mt-1 block text-xs", clash ? "text-[var(--ky-danger)]" : "text-[var(--ky-text-secondary)]")}>
                {clash ? "Another reply uses this shortcut." : "Lowercase letters, numbers and _."}
              </span>
            </label>
          </div>

          <fieldset>
            <legend className="text-sm font-medium text-[var(--ky-text)]">Type</legend>
            <div role="radiogroup" aria-label="Reply type" className="mt-1.5 flex flex-wrap gap-2">
              {TYPES.map((t) => {
                const locked = !isText && Boolean(media?.url) && t.id !== type;
                return (
                  <button
                    key={t.id}
                    type="button"
                    role="radio"
                    aria-checked={type === t.id}
                    disabled={locked || uploading}
                    title={locked ? "Remove the file first to change the type" : undefined}
                    onClick={() => setType(t.id)}
                    className={cn(
                      "inline-flex h-9 items-center gap-2 rounded-xl border px-3.5 text-sm font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)] disabled:cursor-not-allowed disabled:opacity-50",
                      type === t.id ? "border-[var(--ky-primary-subtle-border)] bg-[var(--ky-primary-subtle)] text-[var(--ky-primary-text)]" : "border-[var(--ky-border)] bg-[var(--ky-bg-surface)] text-[var(--ky-text)] hover:bg-[var(--ky-bg-surface-sunken)]",
                    )}
                  >
                    <t.icon className="size-4" aria-hidden /> {t.label}
                  </button>
                );
              })}
            </div>
            {!isText && media?.url && <p className="mt-1.5 text-xs text-[var(--ky-text-secondary)]">To change the type, remove the file first.</p>}
          </fieldset>

          {!isText && (
            <div>
              <p className="mb-1.5 text-sm font-medium text-[var(--ky-text)]">{type === "audio" ? "Audio file" : type.charAt(0).toUpperCase() + type.slice(1)}</p>
              <CannedMediaUploader key={type} type={type} media={media} onChange={setMedia} onBusyChange={setUploading} />
            </div>
          )}

          {type !== "audio" && (
            <label className="block">
              <span className="text-sm font-medium text-[var(--ky-text)]">{isText ? "Message" : "Caption (optional)"}</span>
              <span className="relative mt-1.5 block">
                <textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={maxText} rows={isText ? 7 : 3} placeholder={isText ? "Hi! Your order is confirmed…" : "Add a caption"} className={cn(FIELD, "resize-y py-3 pb-7")} />
                <span className="pointer-events-none absolute bottom-2.5 right-3 text-xs tabular-nums text-[var(--ky-text-secondary)]">
                  {text.length}/{maxText}
                </span>
              </span>
              <span className="mt-1 block text-xs text-[var(--ky-text-secondary)]">
                *bold*, _italic_, ~strike~ work like in WhatsApp.
              </span>
            </label>
          )}

          <div className="flex flex-wrap items-center justify-end gap-3 border-t border-[var(--ky-border)] pt-5">
            {problem && <p className="mr-auto text-sm text-[var(--ky-text-secondary)]">{problem}</p>}
            <Link to={LIST} className={WA_BUTTON}>
              Cancel
            </Link>
            <button type="submit" disabled={Boolean(problem) || submitting || uploading} className={WA_PRIMARY}>
              {submitting ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Save className="size-4" aria-hidden />}
              {submitting ? "Saving…" : editing ? "Save changes" : "Create reply"}
            </button>
          </div>
        </form>

        {/* What the customer will see */}
        <aside aria-labelledby="canned-preview" className={cn(WA_CARD, "h-fit p-5 lg:sticky lg:top-4")}>
          <h2 id="canned-preview" className="text-[15px] font-semibold text-[var(--ky-text)]">
            Preview
          </h2>
          <p className="text-xs text-[var(--ky-text-secondary)]">How the customer sees it</p>
          <div className="mt-4 rounded-2xl bg-[color-mix(in_oklab,var(--ky-success)_8%,var(--ky-bg-surface-sunken))] p-4">
            <div className="ml-auto max-w-[92%] space-y-2 rounded-2xl rounded-tr-sm bg-[color-mix(in_oklab,var(--ky-success)_18%,var(--ky-bg-surface))] p-2.5 shadow-sm">
              {!isText && media?.url && <CannedMediaPreview compact kind={type as Exclude<CannedMessageType, "text">} url={media.url} fileName={media.fileName} mimeType={media.mimeType} size={media.size} />}
              {!isText && !media?.url && <p className="rounded-xl border border-dashed border-[var(--ky-border)] px-3 py-6 text-center text-xs text-[var(--ky-text-secondary)]">Your {type === "audio" ? "audio" : type} shows here</p>}
              {text.trim() ? (
                <p className="whitespace-pre-wrap break-words px-1 text-sm leading-5 text-[var(--ky-text)]" dangerouslySetInnerHTML={{ __html: formatWhatsappMessage(text) }} />
              ) : isText ? (
                <p className="px-1 text-sm text-[var(--ky-text-secondary)]">Your message shows here</p>
              ) : null}
            </div>
          </div>
          <p className="mt-3 text-xs text-[var(--ky-text-secondary)]">
            In a chat: type <code className="rounded bg-[var(--ky-bg-surface-sunken)] px-1">/{effectiveShortcut || "shortcut"}</code>
          </p>
        </aside>
      </div>
    </div>
  );
};

export default CreateMessage;
