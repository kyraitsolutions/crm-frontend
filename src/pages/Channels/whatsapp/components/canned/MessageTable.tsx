import { Check, Circle, Copy, Eye, FileText, Image as ImageIcon, MessageSquareText, Mic, Pencil, Plus, RotateCw, Search, Star, Trash2, TriangleAlert, Video, AlignLeft, X } from "lucide-react";
import { Fragment, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";

import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { WHATSAPP_PATHS } from "@/constants/routes/whatsapp.path";
import { cn } from "@/lib/utils";
import { ToastMessageService } from "@/services";
import { useAuthStore } from "@/stores";
import type { ApiError } from "@/types";
import { formatWhatsappMessage } from "@/utils/textFormat";
import { WhatsAppChatCanvas, WhatsAppOutgoingBubble } from "../../settings/WhatsAppChat";
import { WHATSAPP_SETTINGS_BASE } from "../../settings/whatsapp-settings-nav";
import { WA_BUTTON, WA_CARD, WA_ICON_BUTTON, WA_PRIMARY, WA_THEAD, WhatsAppPageHeader, WhatsAppStateCard } from "../../settings/WhatsAppPageHeader";
import { whatsappCannedMessageService } from "../../services/whatsapp-canned.service";
import { useCannedMessageStore } from "../../store/canned-message.store";
import type { TCannedMessage } from "../../types/canned-message.type";
import { filterCannedMessages } from "../../utils/canned-message.utils";
import { CannedMediaPreview } from "./CannedMediaPreview";

export const CANNED_TYPE_ICON = { text: AlignLeft, image: ImageIcon, video: Video, audio: Mic, document: FileText } as const;
export const CANNED_TYPE_LABEL = { text: "Text", image: "Image", video: "Video", audio: "Audio", document: "Document" } as const;

const toast = new ToastMessageService();
const editPath = (id: string) => `${WHATSAPP_SETTINGS_BASE}/canned-messages/${id}/edit`;
const COLS = 9;

function ReplyStatus({ status }: { status: string }) {
  const published = status === "PUBLISHED";
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-medium",
        published ? "bg-[var(--ky-success-bg)] text-[var(--ky-success)]" : "bg-[var(--ky-bg-surface-sunken)] text-[var(--ky-text-secondary)]",
      )}
    >
      {published ? <Check className="size-3" strokeWidth={2.5} aria-hidden /> : <Circle className="size-3" aria-hidden />}
      {published ? "Published" : status === "DRAFT" ? "Draft" : status}
    </span>
  );
}

/** Settings › WhatsApp › Saved replies (Figma N7): list, favourite, preview, edit, copy shortcut, delete (asks in the row). */
const MessageTable = () => {
  const accountId = useAuthStore((state) => state.accountId);
  const navigate = useNavigate();
  const { messages, loading, error, fetchMessages, removeMessage, upsertMessage } = useCannedMessageStore((state) => state);
  const [search, setSearch] = useState("");
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [preview, setPreview] = useState<TCannedMessage | null>(null);
  const [loadedOnce, setLoadedOnce] = useState(false);

  useEffect(() => {
    if (!accountId) return;
    void fetchMessages(String(accountId), { force: true }).finally(() => setLoadedOnce(true));
  }, [accountId, fetchMessages]);

  const rows = useMemo(() => filterCannedMessages(messages, search), [messages, search]);

  const copy = async (shortcut: string) => {
    try {
      await navigator.clipboard.writeText(`/${shortcut}`);
      toast.success("Shortcut copied");
    } catch {
      toast.error("Couldn't copy the shortcut");
    }
  };

  const remove = async (id: string) => {
    if (!accountId) return;
    setDeleting(true);
    try {
      await whatsappCannedMessageService.remove(String(accountId), id);
      removeMessage(id);
      setConfirmId(null);
      toast.success("Saved reply deleted");
    } catch (err) {
      toast.apiError((err as ApiError).message || "Couldn't delete the saved reply");
    } finally {
      setDeleting(false);
    }
  };

  const favourite = async (id: string) => {
    if (!accountId) return;
    try {
      const response = await whatsappCannedMessageService.toggleFavourite(String(accountId), id);
      if (response.data?.doc) upsertMessage(response.data.doc);
    } catch (err) {
      toast.apiError((err as ApiError).message || "Couldn't update the favourite");
    }
  };

  const newReply = (
    <button type="button" onClick={() => navigate(WHATSAPP_PATHS.createCannedMessage())} className={cn(WA_PRIMARY, "h-10")}>
      <Plus className="size-4" aria-hidden /> New reply
    </button>
  );

  const showSkeleton = (loading || !loadedOnce) && messages.length === 0;
  const failed = !showSkeleton && Boolean(error) && messages.length === 0;

  return (
    <div className="w-full">
      <WhatsAppPageHeader icon={MessageSquareText} title="Saved replies" description="Answers your team sends often. In a chat, type / and the shortcut to insert one." actions={newReply} />

      <section className={cn(WA_CARD, "overflow-hidden")} aria-labelledby="canned-all">
        <div className="flex flex-col gap-3 px-5 py-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 id="canned-all" className="text-[15px] font-medium text-[var(--ky-text)]">
            All replies
          </h2>
          <label className="relative block w-full sm:w-[300px]">
            <span className="sr-only">Search saved replies</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[var(--ky-text-secondary)]" aria-hidden />
            <input
              type="search"
              placeholder="Search by name, shortcut or text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-10 w-full rounded-xl border border-[var(--ky-border)] bg-[var(--ky-bg-surface)] pl-9 pr-3 text-sm text-[var(--ky-text)] outline-none placeholder:text-[var(--ky-text-secondary)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]"
            />
          </label>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-sm">
            <thead>
              <tr className={cn(WA_THEAD, "border-t")}>
                <th className="w-12 py-3 pl-5 pr-1">
                  <Star className="size-3.5" aria-label="Favourite" />
                </th>
                {["Name", "Shortcut", "Type", "Message", "Status", "Created by", "Created"].map((c) => (
                  <th key={c} className="whitespace-nowrap px-3 py-3 font-medium">
                    {c}
                  </th>
                ))}
                <th className="px-3 py-3 font-medium">Actions</th>
              </tr>
            </thead>

            {showSkeleton ? (
              <tbody className="divide-y divide-[var(--ky-border)]" aria-busy="true" aria-label="Loading saved replies">
                {Array.from({ length: 5 }, (_, i) => (
                  <tr key={i}>
                    <td className="py-5 pl-5 pr-1">
                      <Skeleton className="size-3.5 rounded-full" />
                    </td>
                    {["w-20", "w-18", "w-16", i % 2 ? "w-40" : "w-48", "w-18 h-6 rounded-md", "w-18", "w-16", "w-24"].map((w, j) => (
                      <td key={j} className="px-3 py-5">
                        <Skeleton className={cn("h-2.5 rounded-full", w)} />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            ) : (
              rows.length > 0 && (
                <tbody className="divide-y divide-[var(--ky-border)]">
                  {rows.map((item) => {
                    const TypeIcon = CANNED_TYPE_ICON[item.type] ?? AlignLeft;
                    const asking = confirmId === item.id;
                    return (
                      <Fragment key={item.id}>
                        <tr className="text-[var(--ky-text-secondary)] transition-colors hover:bg-[var(--ky-bg-surface-sunken)]">
                          <td className="py-2 pl-3 pr-1">
                            <button
                              type="button"
                              aria-pressed={item.favourite}
                              aria-label={item.favourite ? `Remove ${item.name} from favourites` : `Add ${item.name} to favourites`}
                              onClick={() => void favourite(item.id)}
                              className={WA_ICON_BUTTON}
                            >
                              <Star className={item.favourite ? "size-4 fill-[var(--ky-warning)] text-[var(--ky-warning)]" : "size-4"} aria-hidden />
                            </button>
                          </td>
                          <td className="max-w-[180px] truncate px-3 py-4 text-[15px] font-medium text-[var(--ky-text)]">{item.name}</td>
                          <td className="px-3 py-4">
                            <code className="whitespace-nowrap rounded-md bg-[var(--ky-bg-surface-sunken)] px-2 py-1 font-[family-name:var(--ky-font-mono)] text-[13px] text-[var(--ky-text)]">/{item.shortcut}</code>
                          </td>
                          <td className="whitespace-nowrap px-3 py-4 text-[var(--ky-text)]">
                            <span className="inline-flex items-center gap-2">
                              <TypeIcon className="size-4 text-[var(--ky-text-secondary)]" aria-hidden />
                              {CANNED_TYPE_LABEL[item.type] ?? item.type}
                            </span>
                          </td>
                          <td className="max-w-[220px] truncate px-3 py-4" title={item.text || item.media?.fileName || undefined}>
                            {item.text || item.media?.fileName || "—"}
                          </td>
                          <td className="px-3 py-4">
                            <ReplyStatus status={item.status} />
                          </td>
                          <td className="whitespace-nowrap px-3 py-4 text-[var(--ky-text)]">{item.createdByName || "—"}</td>
                          <td className="whitespace-nowrap px-3 py-4">
                            {item.createdAt ? new Date(item.createdAt).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }) : "—"}
                          </td>
                          <td className="whitespace-nowrap px-3 py-2">
                            {!asking && (
                              <span className="inline-flex items-center gap-0.5">
                                <button type="button" aria-label={`Preview ${item.name}`} title="Preview" onClick={() => setPreview(item)} className={WA_ICON_BUTTON}>
                                  <Eye className="size-4" aria-hidden />
                                </button>
                                <button type="button" aria-label={`Edit ${item.name}`} title="Edit" onClick={() => navigate(editPath(item.id))} className={WA_ICON_BUTTON}>
                                  <Pencil className="size-4" aria-hidden />
                                </button>
                                <button type="button" aria-label={`Copy shortcut /${item.shortcut}`} title="Copy shortcut" onClick={() => void copy(item.shortcut)} className={WA_ICON_BUTTON}>
                                  <Copy className="size-4" aria-hidden />
                                </button>
                                <button type="button" aria-label={`Delete ${item.name}`} title="Delete" onClick={() => setConfirmId(item.id)} className={cn(WA_ICON_BUTTON, "hover:text-[var(--ky-danger)]")}>
                                  <Trash2 className="size-4" aria-hidden />
                                </button>
                              </span>
                            )}
                          </td>
                        </tr>
                        {asking && (
                          <tr className="bg-[var(--ky-danger-bg)]">
                            <td colSpan={COLS} className="px-5 py-2.5">
                              <div role="alertdialog" aria-labelledby={`del-${item.id}`} className="flex items-center justify-between gap-3">
                                <p id={`del-${item.id}`} className="flex items-center gap-2 text-sm font-medium text-[var(--ky-danger)]">
                                  <TriangleAlert className="size-4" aria-hidden /> Delete “{item.name}”?
                                </p>
                                <span className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    disabled={deleting}
                                    onClick={() => void remove(item.id)}
                                    className="h-10 rounded-xl px-4 text-sm font-medium text-[var(--ky-danger)] outline-none hover:bg-[color-mix(in_oklab,var(--ky-danger)_12%,transparent)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)] disabled:opacity-60"
                                  >
                                    {deleting ? "Deleting…" : "Delete"}
                                  </button>
                                  <button type="button" autoFocus disabled={deleting} onClick={() => setConfirmId(null)} className={cn(WA_BUTTON, "h-10")}>
                                    Cancel
                                  </button>
                                </span>
                              </div>
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    );
                  })}
                </tbody>
              )
            )}
          </table>
        </div>

        {failed ? (
          <WhatsAppStateCard
            bare
            tone="warning"
            icon={TriangleAlert}
            title="Couldn’t load saved replies"
            description="Something went wrong while loading them."
            action={
              <button type="button" onClick={() => void fetchMessages(String(accountId), { force: true })} className={WA_BUTTON}>
                <RotateCw className="size-4" aria-hidden /> Try again
              </button>
            }
          />
        ) : (
          !showSkeleton &&
          rows.length === 0 && (
            <WhatsAppStateCard
              bare
              tone="brand"
              icon={MessageSquareText}
              title={search ? "No saved replies match your search" : "No saved replies yet"}
              description={search ? "Try a different name, shortcut or word." : "Create a reply your team can reuse in WhatsApp chats."}
              action={search ? undefined : newReply}
            />
          )
        )}

        {!showSkeleton && rows.length > 0 && (
          <p className="border-t border-[var(--ky-border)] px-5 py-3.5 text-[13px] text-[var(--ky-text-secondary)]">
            Showing {rows.length} saved {rows.length === 1 ? "reply" : "replies"}
            {search && rows.length !== messages.length ? ` of ${messages.length}` : ""}
          </p>
        )}
      </section>

      <Dialog open={Boolean(preview)} onOpenChange={(open) => !open && setPreview(null)}>
        <DialogContent showCloseButton={false} className="w-[calc(100%-2rem)] max-w-[512px] gap-0 overflow-hidden rounded-2xl border-[var(--ky-border)] bg-[var(--ky-bg-surface)] p-0 text-[var(--ky-text)]">
          {preview && (
            <>
              <div className="flex items-start justify-between gap-3 border-b border-[var(--ky-border)] px-6 py-5">
                <div className="min-w-0">
                  <p className="text-[11px] font-medium uppercase tracking-wide text-[var(--ky-text-secondary)]">Saved reply preview</p>
                  <DialogTitle className="mt-1 truncate text-xl font-semibold text-[var(--ky-text)]">{preview.name}</DialogTitle>
                  <DialogDescription className="mt-1 text-[13px] text-[var(--ky-text-secondary)]">
                    /{preview.shortcut} · {CANNED_TYPE_LABEL[preview.type] ?? preview.type}
                  </DialogDescription>
                </div>
                <button
                  type="button"
                  onClick={() => setPreview(null)}
                  aria-label="Close preview"
                  className="grid size-8 shrink-0 place-items-center rounded-lg bg-[var(--ky-bg-surface-sunken)] text-[var(--ky-text-secondary)] outline-none hover:text-[var(--ky-text)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]"
                >
                  <X className="size-4" aria-hidden />
                </button>
              </div>
              <div className="max-h-[65dvh] overflow-y-auto px-6 py-5">
                <h3 className="mb-3 text-sm font-semibold">WhatsApp preview</h3>
                <WhatsAppChatCanvas>
                  <WhatsAppOutgoingBubble className="max-w-[80%]">
                    {preview.type !== "text" && preview.media?.url && (
                      <CannedMediaPreview compact kind={preview.type} url={preview.media.url} fileName={preview.media.fileName} mimeType={preview.media.mimeType} size={preview.media.size} />
                    )}
                    {preview.text && <p className="whitespace-pre-wrap break-words px-0.5 text-[13px] leading-5" dangerouslySetInnerHTML={{ __html: formatWhatsappMessage(preview.text) }} />}
                  </WhatsAppOutgoingBubble>
                </WhatsAppChatCanvas>
              </div>
              <div className="flex justify-end gap-2 border-t border-[var(--ky-border)] px-6 py-4">
                <button type="button" onClick={() => setPreview(null)} className={cn(WA_BUTTON, "h-10")}>
                  Close
                </button>
                <button type="button" onClick={() => navigate(editPath(preview.id))} className={cn(WA_PRIMARY, "h-10")}>
                  <Pencil className="size-4" aria-hidden /> Edit
                </button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default MessageTable;
