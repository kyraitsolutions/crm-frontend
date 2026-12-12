import { AlignLeft, CircleAlert, FileText, Image as ImageIcon, Info, Loader2, Lock, MessageSquare, MessageSquareText, Mic, Video, type LucideIcon } from "lucide-react";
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
import { WhatsAppChatCanvas, WhatsAppOutgoingBubble } from "../../settings/WhatsAppChat";
import { whatsappCannedMessageService } from "../../services/whatsapp-canned.service";
import { useCannedMessageStore } from "../../store/canned-message.store";
import type { CannedMessageMedia, CannedMessageType } from "../../types/canned-message.type";
import { CannedMediaPreview } from "./CannedMediaPreview";
import CannedMediaUploader from "./CannedMediaUploader";

const TYPES: { id: CannedMessageType; label: string; icon: LucideIcon }[] = [
  { id: "text", label: "Text", icon: AlignLeft },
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
    ? "Enter a name"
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
      <div className="space-y-4" aria-busy="true">
        <Skeleton className="h-16 rounded-2xl" />
        <Skeleton className="h-96 rounded-2xl" />
      </div>
    );
  }

  if (missing) {
    return (
      <div className="w-full">
        <p className="rounded-2xl border border-dashed border-[var(--ky-border)] px-6 py-10 text-center text-sm text-[var(--ky-text-secondary)]">
          This saved reply doesn't exist any more.{" "}
          <Link to={LIST} className="font-medium text-[var(--ky-primary-text)] hover:underline">
            Back to saved replies
          </Link>
        </p>
      </div>
    );
  }

  const typeLabel = type === "audio" ? "audio file" : type;
  const heading = editing ? "Edit saved reply" : "New saved reply";

  return (
    <div className="w-full">
      <WhatsAppPageHeader icon={MessageSquareText} title={heading} back={{ to: LIST, label: "Saved replies" }} />

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
        <form
          aria-labelledby="canned-details"
          className={cn(WA_CARD, "overflow-hidden")}
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          <div className="space-y-6 p-5 sm:p-6">
            <div>
              <h2 id="canned-details" className="text-base font-semibold text-[var(--ky-text)]">
                Reply details
              </h2>
              <p className="mt-1 text-[13px] text-[var(--ky-text-secondary)]">Set up a shortcut and the message it inserts.</p>
            </div>

            <label className="block">
              <span className="text-sm font-medium text-[var(--ky-text)]">Name</span>
              <input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder="e.g. Price list" className={cn(FIELD, "mt-2 h-11")} />
              <span className="mt-2 block text-[13px] text-[var(--ky-text-secondary)]">For your team; customers don't see it.</span>
            </label>

            <label className="block">
              <span className="text-sm font-medium text-[var(--ky-text)]">Shortcut</span>
              <span
                className={cn(
                  "mt-2 flex h-11 overflow-hidden rounded-xl border bg-[var(--ky-bg-surface)] focus-within:ring-2 focus-within:ring-[var(--ky-ring)]",
                  clash ? "border-[var(--ky-danger)]" : "border-[var(--ky-border)]",
                )}
              >
                <span className="grid w-11 shrink-0 place-items-center border-r border-[var(--ky-border)] bg-[var(--ky-bg-surface-sunken)] text-sm text-[var(--ky-text-secondary)]" aria-hidden>
                  /
                </span>
                <input
                  value={effectiveShortcut}
                  onChange={(e) => {
                    setShortcutTouched(true);
                    setShortcut(e.target.value);
                  }}
                  maxLength={40}
                  aria-invalid={clash}
                  aria-describedby="canned-shortcut-help"
                  placeholder="price_list"
                  className="min-w-0 flex-1 bg-transparent px-3 font-[family-name:var(--ky-font-mono)] text-sm text-[var(--ky-text)] outline-none placeholder:text-[var(--ky-text-secondary)]"
                />
              </span>
              <span id="canned-shortcut-help" className={cn("mt-2 flex items-center gap-1.5 text-[13px]", clash ? "text-[var(--ky-danger)]" : "text-[var(--ky-text-secondary)]")}>
                {clash && <CircleAlert className="size-3.5" aria-hidden />}
                {clash ? "Another reply uses this shortcut." : "Lowercase letters, numbers and _."}
              </span>
            </label>

            <fieldset className="@container">
              <legend className="text-sm font-medium text-[var(--ky-text)]">Type</legend>
              {/* Five across when the labels fit, otherwise 3 + 2. */}
              <div role="radiogroup" aria-label="Reply type" className="mt-2 grid grid-cols-3 gap-1 rounded-xl bg-[var(--ky-bg-surface-sunken)] p-1 @[560px]:grid-cols-5">
                {TYPES.map((t) => {
                  const locked = !isText && Boolean(media?.url) && t.id !== type;
                  const selected = type === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      disabled={locked || uploading}
                      title={locked ? "Remove the file first to change the type" : undefined}
                      onClick={() => setType(t.id)}
                      className={cn(
                        "inline-flex h-10 min-w-0 items-center justify-center gap-2 rounded-lg px-2 text-sm outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)] disabled:cursor-not-allowed disabled:opacity-50",
                        selected
                          ? "border border-[var(--ky-border)] bg-[var(--ky-bg-surface)] font-medium text-[var(--ky-text)] shadow-[var(--ky-shadow-xs)]"
                          : "text-[var(--ky-text-secondary)] hover:text-[var(--ky-text)]",
                      )}
                    >
                      <t.icon className={cn("size-4 shrink-0", selected && "text-[var(--ky-primary-text)]")} aria-hidden />
                      <span className="truncate">{t.label}</span>
                    </button>
                  );
                })}
              </div>
              {!isText && media?.url && (
                <p className="mt-2 flex items-center gap-1.5 text-[13px] text-[var(--ky-text-secondary)]">
                  <Lock className="size-3.5" aria-hidden /> To change the type, remove the file first.
                </p>
              )}
            </fieldset>

            {!isText && (
              <div>
                <p className="mb-2 text-sm font-medium text-[var(--ky-text)]">{type === "audio" ? "Audio file" : type.charAt(0).toUpperCase() + type.slice(1)}</p>
                <CannedMediaUploader key={type} type={type} media={media} onChange={setMedia} onBusyChange={setUploading} />
              </div>
            )}

            {type !== "audio" && (
              <label className="block">
                <span className="text-sm font-medium text-[var(--ky-text)]">{isText ? "Message" : "Caption (optional)"}</span>
                <textarea
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  maxLength={maxText}
                  rows={isText ? 5 : 3}
                  placeholder={isText ? "Type your message…" : "Add a caption"}
                  className={cn(FIELD, "mt-2 resize-y py-3")}
                />
                <span className="mt-2 flex items-center justify-between gap-3 text-[13px] text-[var(--ky-text-secondary)]">
                  <span>*bold*, _italic_, ~strike~ work like in WhatsApp.</span>
                  <span className="tabular-nums">
                    {text.length}/{maxText}
                  </span>
                </span>
              </label>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3 border-t border-[var(--ky-border)] px-5 py-4 sm:px-6">
            {problem && (
              <p className="mr-auto flex items-center gap-1.5 text-[13px] text-[var(--ky-text-secondary)]">
                <Info className="size-3.5 shrink-0" aria-hidden /> {problem}
              </p>
            )}
            <Link to={LIST} className={cn(WA_BUTTON, "h-10 px-5")}>
              Cancel
            </Link>
            <button type="submit" disabled={Boolean(problem) || submitting || uploading} className={cn(WA_PRIMARY, "h-10 px-5 disabled:bg-[var(--ky-bg-surface-sunken)] disabled:text-[var(--ky-text-disabled)] disabled:opacity-100")}>
              {submitting && <Loader2 className="size-4 animate-spin" aria-hidden />}
              {submitting ? "Saving…" : editing ? "Save changes" : "Create reply"}
            </button>
          </div>
        </form>

        {/* What the customer will see */}
        <aside aria-labelledby="canned-preview" className={cn(WA_CARD, "p-5 xl:sticky xl:top-4")}>
          <h2 id="canned-preview" className="text-base font-semibold text-[var(--ky-text)]">
            Preview · How the customer sees it
          </h2>
          <div className="mt-4 overflow-hidden rounded-xl">
            <p className="flex items-center gap-2 bg-[#075e54] px-4 py-3 text-sm font-medium text-white">
              <MessageSquare className="size-4" aria-hidden /> WhatsApp
            </p>
            <WhatsAppChatCanvas className="min-h-[200px] rounded-none">
              <WhatsAppOutgoingBubble>
                {!isText && media?.url && (
                  <CannedMediaPreview compact kind={type as Exclude<CannedMessageType, "text">} url={media.url} fileName={media.fileName} mimeType={media.mimeType} size={media.size} />
                )}
                {!isText && !media?.url && (
                  <div className="flex items-center gap-3 rounded-lg bg-white/80 p-2.5">
                    <span className="grid size-8 place-items-center rounded-md bg-[#f0f2f5] text-[#54656f]" aria-hidden>
                      {(() => {
                        const Icon = TYPES.find((t) => t.id === type)?.icon ?? FileText;
                        return <Icon className="size-4" />;
                      })()}
                    </span>
                    <span className="min-w-0 leading-tight">
                      <span className="block text-sm font-medium">Your {typeLabel}</span>
                      <span className="block text-xs text-[#667781]">No file selected</span>
                    </span>
                  </div>
                )}
                {text.trim() && type !== "audio" ? (
                  <p className="whitespace-pre-wrap break-words px-0.5 text-[13px] leading-5" dangerouslySetInnerHTML={{ __html: formatWhatsappMessage(text) }} />
                ) : isText ? (
                  <p className="px-0.5 text-[13px]">Your message will appear here.</p>
                ) : null}
              </WhatsAppOutgoingBubble>
            </WhatsAppChatCanvas>
          </div>
          <p className="mt-4 flex items-center gap-2 text-[13px] text-[var(--ky-text-secondary)]">
            In a chat: type
            <code className="rounded-md bg-[var(--ky-bg-surface-sunken)] px-2 py-1 font-[family-name:var(--ky-font-mono)] text-[13px] text-[var(--ky-text)]">/{effectiveShortcut || "shortcut"}</code>
          </p>
        </aside>
      </div>
    </div>
  );
};

export default CreateMessage;
