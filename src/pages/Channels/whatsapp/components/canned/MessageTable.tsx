import { Skeleton } from '@/components/ui/skeleton';
import { WHATSAPP_PATHS } from '@/constants/routes/whatsapp.path';
import { ToastMessageService } from '@/services';
import { useAuthStore } from '@/stores';
import type { ApiError } from '@/types';
import { Copy, Eye, FileText, Image as ImageIcon, MessageSquareText, Mic, Pencil, Plus, Search, Star, Trash2, Type, Video } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { formatWhatsappMessage } from '@/utils/textFormat';
import type { TCannedMessage } from '../../types/canned-message.type';
import { WHATSAPP_SETTINGS_BASE } from '../../settings/whatsapp-settings-nav';
import { CannedMediaPreview } from './CannedMediaPreview';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { whatsappCannedMessageService } from '../../services/whatsapp-canned.service';
import { useCannedMessageStore } from '../../store/canned-message.store';
import { filterCannedMessages } from '../../utils/canned-message.utils';
import { WA_PRIMARY, WhatsAppPageHeader } from '../../settings/WhatsAppPageHeader';

const TYPE_ICON = { text: Type, image: ImageIcon, video: Video, audio: Mic, document: FileText } as const;
const TYPE_LABEL = { text: 'Text', image: 'Image', video: 'Video', audio: 'Audio', document: 'Document' } as const;

const MessageTable = ({ type }: { type: string }) => {
    const { accountId } = useAuthStore((state) => state);
    const navigate = useNavigate()
    const { messages, loading, fetchMessages, removeMessage, upsertMessage } =
        useCannedMessageStore((state) => state);
    const [search, setSearch] = useState("");
    const [confirmId, setConfirmId] = useState<string | null>(null);
    const [preview, setPreview] = useState<TCannedMessage | null>(null);
    const toastService = new ToastMessageService();

    useEffect(() => {
        if (!accountId) return;
        void fetchMessages(String(accountId), { force: true });
    }, [accountId, fetchMessages]);

    const rows = useMemo(() => {
        return filterCannedMessages(messages, search).filter((item) => {
            if (type === "all") return true;
            return item.status.toLowerCase() === type.toLowerCase();
        });
    }, [messages, search, type]);

    const handleCopy = async (shortcut: string) => {
        try {
            await navigator.clipboard.writeText(`/${shortcut}`);
            toastService.success("Shortcut copied");
        } catch {
            toastService.error("Unable to copy shortcut");
        }
    };

    const handleDelete = async (id: string) => {
        if (!accountId) return;
        try {
            await whatsappCannedMessageService.remove(String(accountId), id);
            removeMessage(id);
            setConfirmId(null);
            toastService.success("Saved reply deleted");
        } catch (error) {
            const err = error as ApiError;
            toastService.apiError(err.message || "Failed to delete canned message");
        }
    };

    const handleFavourite = async (id: string) => {
        if (!accountId) return;
        try {
            const response = await whatsappCannedMessageService.toggleFavourite(
                String(accountId),
                id,
            );
            if (response.data?.doc) upsertMessage(response.data.doc);
        } catch (error) {
            const err = error as ApiError;
            toastService.apiError(err.message || "Failed to update favourite");
        }
    };

    const iconButton =
        "inline-grid size-8 place-items-center rounded-lg text-[var(--ky-text-secondary)] outline-none hover:bg-[var(--ky-bg-surface)] hover:text-[var(--ky-text)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]";

    return (
        <div>
            <WhatsAppPageHeader
                icon={MessageSquareText}
                title="Saved replies"
                description="Answers your team sends often. In a chat, type / and the shortcut to insert one."
                actions={
                    <button type="button" onClick={() => navigate(WHATSAPP_PATHS.createCannedMessage())} className={WA_PRIMARY}>
                        <Plus className="size-4" aria-hidden /> New reply
                    </button>
                }
            />

            <label className="relative mb-4 block w-full max-w-sm">
                <span className="sr-only">Search saved replies</span>
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[var(--ky-text-secondary)]" aria-hidden />
                <input
                    type="search"
                    placeholder="Search by name, shortcut or text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="h-9 w-full rounded-xl border border-[var(--ky-border)] bg-[var(--ky-bg-surface)] pl-9 pr-3 text-sm text-[var(--ky-text)] outline-none placeholder:text-[var(--ky-text-secondary)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]"
                />
            </label>

            {loading && messages.length === 0 ? (
                <div className="space-y-2" aria-busy="true" aria-label="Loading saved replies">
                    {Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-12 rounded-xl" />)}
                </div>
            ) : rows.length === 0 ? (
                <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-[var(--ky-border)] px-6 py-14 text-center">
                    <MessageSquareText className="size-6 text-[var(--ky-text-secondary)]" aria-hidden />
                    <p className="text-sm font-medium text-[var(--ky-text)]">{search ? "No saved replies match your search" : "No saved replies yet"}</p>
                    {!search && <p className="max-w-sm text-sm text-[var(--ky-text-secondary)]">Save answers to common questions so anyone on your team can send them in one tap.</p>}
                </div>
            ) : (
                <div className="overflow-x-auto rounded-2xl border border-[var(--ky-border)] bg-[var(--ky-bg-surface)]">
                    <table className="w-full min-w-[760px] text-sm">
                        <thead>
                            <tr className="border-b border-[var(--ky-border)] text-left text-xs text-[var(--ky-text-secondary)]">
                                <th className="w-10 px-3 py-3"><span className="sr-only">Favourite</span></th>
                                <th className="px-3 py-3 font-medium">Name</th>
                                <th className="px-4 py-3 font-medium">Shortcut</th>
                                <th className="px-4 py-3 font-medium">Type</th>
                                <th className="px-4 py-3 font-medium">Message</th>
                                <th className="px-4 py-3 font-medium">Status</th>
                                <th className="px-4 py-3 font-medium">Created by</th>
                                <th className="px-4 py-3 font-medium">Created</th>
                                <th className="px-5 py-3 text-right font-medium"><span className="sr-only">Actions</span></th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--ky-border)]">
                            {rows.map((item) => (
                                <tr key={item.id} className="text-[var(--ky-text)] transition-colors hover:bg-[var(--ky-bg-surface-sunken)]">
                                    <td className="px-3 py-3">
                                        <button
                                            type="button"
                                            aria-pressed={item.favourite}
                                            aria-label={item.favourite ? `Remove ${item.name} from favourites` : `Add ${item.name} to favourites`}
                                            onClick={() => void handleFavourite(item.id)}
                                            className={iconButton}
                                        >
                                            <Star className={item.favourite ? "size-4 fill-[var(--ky-warning)] text-[var(--ky-warning)]" : "size-4"} aria-hidden />
                                        </button>
                                    </td>
                                    <td className="max-w-[200px] truncate px-3 py-3 font-medium">{item.name}</td>
                                    <td className="px-4 py-3">
                                        <code className="rounded-md bg-[var(--ky-bg-surface-sunken)] px-1.5 py-0.5 text-xs">/{item.shortcut}</code>
                                    </td>
                                    <td className="whitespace-nowrap px-4 py-3 text-[var(--ky-text-secondary)]">
                                        {(() => { const Icon = TYPE_ICON[item.type] ?? Type; return <span className="inline-flex items-center gap-1.5"><Icon className="size-3.5" aria-hidden />{TYPE_LABEL[item.type] ?? item.type}</span>; })()}
                                    </td>
                                    <td className="max-w-xs truncate px-4 py-3 text-[var(--ky-text-secondary)]" title={item.text || item.media?.fileName}>{item.text || item.media?.fileName || '—'}</td>
                                    <td className="px-4 py-3">
                                        <span className={item.status === "PUBLISHED"
                                            ? "inline-flex rounded-md bg-[color-mix(in_oklab,var(--ky-success)_14%,var(--ky-bg-surface))] px-2 py-0.5 text-xs font-medium text-[var(--ky-success)]"
                                            : "inline-flex rounded-md bg-[var(--ky-bg-surface-sunken)] px-2 py-0.5 text-xs font-medium text-[var(--ky-text-secondary)]"}>
                                            {item.status === "PUBLISHED" ? "Published" : item.status === "DRAFT" ? "Draft" : item.status}
                                        </span>
                                    </td>
                                    <td className="px-4 py-3 text-[var(--ky-text-secondary)]">{item.createdByName || "—"}</td>
                                    <td className="whitespace-nowrap px-4 py-3 text-[var(--ky-text-secondary)]">
                                        {item.createdAt ? new Date(item.createdAt).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : "—"}
                                    </td>
                                    <td className="whitespace-nowrap px-5 py-3 text-right">
                                        {confirmId === item.id ? (
                                            <span className="inline-flex items-center gap-1.5">
                                                <span className="text-xs text-[var(--ky-text-secondary)]">Delete “{item.name}”?</span>
                                                <button type="button" onClick={() => void handleDelete(item.id)} className="h-7 rounded-lg bg-[var(--ky-danger)] px-2.5 text-xs font-semibold text-white outline-none focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]">Delete</button>
                                                <button type="button" onClick={() => setConfirmId(null)} className="h-7 rounded-lg px-2 text-xs font-medium text-[var(--ky-text)] outline-none hover:bg-[var(--ky-bg-surface)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]">Cancel</button>
                                            </span>
                                        ) : (
                                            <span className="inline-flex items-center gap-1">
                                                <button type="button" aria-label={`Preview ${item.name}`} title="Preview" onClick={() => setPreview(item)} className={iconButton}>
                                                    <Eye className="size-4" aria-hidden />
                                                </button>
                                                <button type="button" aria-label={`Edit ${item.name}`} title="Edit" onClick={() => navigate(`${WHATSAPP_SETTINGS_BASE}/canned-messages/${item.id}/edit`)} className={iconButton}>
                                                    <Pencil className="size-4" aria-hidden />
                                                </button>
                                                <button type="button" aria-label={`Copy shortcut /${item.shortcut}`} title="Copy shortcut" onClick={() => void handleCopy(item.shortcut)} className={iconButton}>
                                                    <Copy className="size-4" aria-hidden />
                                                </button>
                                                <button type="button" aria-label={`Delete ${item.name}`} title="Delete" onClick={() => setConfirmId(item.id)} className={iconButton + " hover:text-[var(--ky-danger)]"}>
                                                    <Trash2 className="size-4" aria-hidden />
                                                </button>
                                            </span>
                                        )}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}

            <Dialog open={Boolean(preview)} onOpenChange={(open) => !open && setPreview(null)}>
                <DialogContent className="w-[calc(100%-2rem)] max-w-md gap-0 rounded-2xl border-[var(--ky-border)] bg-[var(--ky-bg-surface)] p-0 text-[var(--ky-text)]">
                    {preview && (
                        <>
                            <div className="border-b border-[var(--ky-border)] px-5 py-4">
                                <DialogTitle className="pr-8 text-base font-semibold text-[var(--ky-text)]">{preview.name}</DialogTitle>
                                <DialogDescription className="mt-0.5 text-[13px] text-[var(--ky-text-secondary)]">
                                    /{preview.shortcut} · {TYPE_LABEL[preview.type] ?? preview.type}
                                </DialogDescription>
                            </div>
                            <div className="max-h-[70dvh] overflow-y-auto bg-[color-mix(in_oklab,var(--ky-success)_8%,var(--ky-bg-surface-sunken))] p-5">
                                <div className="ml-auto max-w-[92%] space-y-2 rounded-2xl rounded-tr-sm bg-[color-mix(in_oklab,var(--ky-success)_18%,var(--ky-bg-surface))] p-2.5 shadow-sm">
                                    {preview.type !== 'text' && preview.media?.url && (
                                        <CannedMediaPreview kind={preview.type} url={preview.media.url} fileName={preview.media.fileName} mimeType={preview.media.mimeType} size={preview.media.size} />
                                    )}
                                    {preview.text && (
                                        <p className="whitespace-pre-wrap break-words px-1 text-sm leading-5" dangerouslySetInnerHTML={{ __html: formatWhatsappMessage(preview.text) }} />
                                    )}
                                </div>
                            </div>
                            <div className="flex justify-end gap-2 border-t border-[var(--ky-border)] px-5 py-3">
                                <button type="button" onClick={() => setPreview(null)} className="h-9 rounded-xl px-3.5 text-sm font-medium text-[var(--ky-text)] outline-none hover:bg-[var(--ky-bg-surface-sunken)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]">Close</button>
                                <button type="button" onClick={() => navigate(`${WHATSAPP_SETTINGS_BASE}/canned-messages/${preview.id}/edit`)} className={WA_PRIMARY}>
                                    <Pencil className="size-4" aria-hidden /> Edit
                                </button>
                            </div>
                        </>
                    )}
                </DialogContent>
            </Dialog>
        </div>
    )
}

export default MessageTable
