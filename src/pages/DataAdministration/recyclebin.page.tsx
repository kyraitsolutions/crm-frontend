import { Clock3, FileText, Film, Image, Info, MessagesSquare, Mic, Paperclip, RotateCcw, Trash2, TriangleAlert, UserRound } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";

import { KyraButton, KyraCheckbox } from "@/components/kyra";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { WORKSPACE_DIALOG } from "@/components/workspace/workspace-editor";
import { cn } from "@/lib/utils";
import { hasPermission, PERMISSIONS } from "@/rbac";
import { ToastMessageService } from "@/services";
import { useAuthStore } from "@/stores";
import { useAccountAccessStore } from "@/stores/account-access.store";
import type { ApiError } from "@/types";
import { timeAgo } from "@/utils/date.utils";
import { recyclebinService, type TRecycleItem } from "./services/recyclebin.service";

// Settings › Data › Recycle bin: deleted conversations and contacts stay 30 days. Select to
// restore or delete forever; "Empty recycle bin" deletes everything (with a confirm).

const toast = new ToastMessageService();
const CARD = "rounded-2xl border border-[var(--ky-border)] bg-[var(--ky-bg-surface)]";
const DAY = 24 * 60 * 60 * 1000;

const TYPE: Record<string, { label: string; icon: typeof UserRound }> = {
  conversation: { label: "Conversation", icon: MessagesSquare },
  contact: { label: "Contact", icon: UserRound },
};
const FILE: Record<string, { label: string; icon: typeof UserRound }> = {
  image: { label: "Photo", icon: Image },
  video: { label: "Video", icon: Film },
  audio: { label: "Voice note / audio", icon: Mic },
  document: { label: "Document", icon: FileText },
  emailAttachment: { label: "Email attachment", icon: Paperclip },
};

export const daysLeft = (expiresAt?: string, now = Date.now()) => {
  if (!expiresAt) return null;
  const time = new Date(expiresAt).getTime();
  return Number.isNaN(time) ? null : Math.max(0, Math.ceil((time - now) / DAY));
};

type TConfirm = { kind: "delete"; ids: string[] } | { kind: "empty" } | null;

export default function Recyclebin() {
  const accountId = String(useAuthStore((s) => s.accountId) ?? "");
  const user = useAuthStore((s) => s.user);
  const accountPermissions = useAccountAccessStore((s) => s.permissions);
  const canEdit = hasPermission([...(accountPermissions ?? []), ...(user?.permissions ?? [])], PERMISSIONS.RECYCLE_BIN.UPDATE);

  const [items, setItems] = useState<TRecycleItem[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [selected, setSelected] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState<TConfirm>(null);

  const load = useCallback(async () => {
    if (!accountId) return;
    setStatus((s) => (s === "ready" ? s : "loading"));
    try {
      const res = await recyclebinService.list(accountId);
      setItems(res?.docs ?? []);
      setSelected([]);
      setStatus("ready");
    } catch {
      setStatus("error");
    }
  }, [accountId]);

  useEffect(() => {
    void load();
  }, [load]);

  const allSelected = items.length > 0 && selected.length === items.length;
  const toggle = (id: string) => setSelected((list) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]));
  const names = useMemo(() => new Map(items.map((item) => [item.id, item.name])), [items]);

  const restore = async () => {
    setBusy(true);
    try {
      const res = await recyclebinService.restore(accountId, selected);
      const restored = res?.doc?.restored ?? selected.length;
      toast.success(restored === 1 ? `${names.get(selected[0]) ?? "Record"} restored` : `${restored} records restored`);
      if (res?.doc?.skipped) toast.error(`${res.doc.skipped} had already expired and couldn't be restored.`);
      await load();
    } catch (e) {
      toast.apiError((e as ApiError)?.message || "Couldn't restore. Try again.");
    } finally {
      setBusy(false);
    }
  };

  const runConfirm = async () => {
    if (!confirm) return;
    setBusy(true);
    try {
      if (confirm.kind === "empty") {
        await recyclebinService.empty(accountId);
        toast.success("Recycle bin emptied");
      } else {
        await recyclebinService.remove(accountId, confirm.ids);
        toast.success(confirm.ids.length === 1 ? "Deleted forever" : `${confirm.ids.length} records deleted forever`);
      }
      setConfirm(null);
      await load();
    } catch (e) {
      toast.apiError((e as ApiError)?.message || "Couldn't delete. Try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="w-full pb-4">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0 flex-1 basis-80">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ky-primary-text)]">Data</p>
          <h1 className="mt-1 text-xl font-semibold text-[var(--ky-text)]">
            Recycle bin
            {status === "ready" && <span className="ml-2 text-sm font-normal text-[var(--ky-text-secondary)]">{items.length}</span>}
          </h1>
          <p className="mt-1 max-w-3xl text-sm text-[var(--ky-text-secondary)]">Deleted conversations, contacts and files stay here for 30 days. Restore them before they're removed for good.</p>
        </div>
        {canEdit && status === "ready" && items.length > 0 && (
          <KyraButton variant="danger" onClick={() => setConfirm({ kind: "empty" })} disabled={busy}>
            <Trash2 className="size-4" aria-hidden /> Empty recycle bin
          </KyraButton>
        )}
      </div>

      {status === "loading" ? (
        <ul className={cn(CARD, "mt-6 divide-y divide-[var(--ky-border)]")} aria-busy="true" aria-label="Loading deleted records">
          {[0, 1, 2].map((i) => (
            <li key={i} className="flex items-center gap-4 px-4 py-4">
              <span className="size-10 animate-pulse rounded-xl bg-[var(--ky-bg-surface-sunken)]" />
              <span className="h-4 w-48 animate-pulse rounded-md bg-[var(--ky-bg-surface-sunken)]" />
            </li>
          ))}
        </ul>
      ) : status === "error" ? (
        <div role="alert" className={cn(CARD, "mt-6 flex flex-col items-center px-6 py-12 text-center")}>
          <span className="grid size-11 place-items-center rounded-xl bg-[var(--ky-warning-bg)] text-[var(--ky-warning)]">
            <TriangleAlert className="size-5" aria-hidden />
          </span>
          <p className="mt-4 text-base font-semibold text-[var(--ky-text)]">Couldn't load the recycle bin</p>
          <p className="mt-1 text-sm text-[var(--ky-text-secondary)]">Check your connection and try again.</p>
          <KyraButton variant="secondary" onClick={() => void load()} className="mt-5">
            Try again
          </KyraButton>
        </div>
      ) : items.length === 0 ? (
        <div className={cn(CARD, "mt-6 flex flex-col items-center px-6 py-14 text-center")}>
          <span className="grid size-11 place-items-center rounded-xl bg-[var(--ky-primary-subtle)] text-[var(--ky-primary-text)]">
            <Trash2 className="size-5" aria-hidden />
          </span>
          <p className="mt-4 text-base font-semibold text-[var(--ky-text)]">The recycle bin is empty</p>
          <p className="mt-1 max-w-sm text-sm text-[var(--ky-text-secondary)]">When you delete a conversation or contact, it waits here for 30 days in case you need it back.</p>
        </div>
      ) : (
        <section aria-label="Deleted records" className={cn(CARD, "mt-6 overflow-hidden")}>
          <div className="flex min-h-14 flex-wrap items-center gap-3 border-b border-[var(--ky-border)] bg-[var(--ky-bg-surface-sunken)] px-4 py-2 sm:px-5">
            {canEdit && (
              <KyraCheckbox
                id="recycle-all"
                checked={allSelected}
                onCheckedChange={(checked) => setSelected(checked ? items.map((item) => item.id) : [])}
                label={selected.length ? `${selected.length} selected` : "Select all"}
              />
            )}
            {!canEdit && <span className="text-sm text-[var(--ky-text-secondary)]">{items.length} deleted records</span>}
            {canEdit && selected.length > 0 && (
              <div className="ml-auto flex flex-wrap items-center gap-2">
                <KyraButton variant="secondary" size="sm" onClick={() => void restore()} loading={busy && !confirm} loadingText="Restoring…" disabled={busy}>
                  <RotateCcw className="size-4" aria-hidden /> Restore
                </KyraButton>
                <KyraButton variant="danger" size="sm" onClick={() => setConfirm({ kind: "delete", ids: selected })} disabled={busy}>
                  <Trash2 className="size-4" aria-hidden /> Delete forever
                </KyraButton>
              </div>
            )}
          </div>
          <ul className="divide-y divide-[var(--ky-border)]" aria-label="Deleted records list">
            {items.map((item) => {
              const type = item.type === "media" ? (FILE[item.kind ?? ""] ?? { label: "File", icon: FileText }) : (TYPE[item.type] ?? { label: item.type, icon: Trash2 });
              const Icon = type.icon;
              const left = daysLeft(item.expiresAt);
              const soon = left !== null && left <= 3;
              return (
                <li key={item.id} className={cn("flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-4 sm:px-5", selected.includes(item.id) && "bg-[var(--ky-primary-subtle)]")}>
                  {canEdit && (
                    <KyraCheckbox id={`recycle-${item.id}`} checked={selected.includes(item.id)} onCheckedChange={() => toggle(item.id)} label={<span className="sr-only">Select {item.name}</span>} />
                  )}
                  <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-xl bg-[var(--ky-bg-surface-sunken)] text-[var(--ky-text-secondary)]">
                    <Icon className="size-[18px]" />
                  </span>
                  <div className="min-w-0 flex-1 basis-48">
                    <p className="truncate font-medium text-[var(--ky-text)]">{item.name}</p>
                    <p className="mt-0.5 text-xs text-[var(--ky-text-secondary)]">
                      {type.label}
                      {item.deletedAt && ` · deleted ${timeAgo(item.deletedAt)}`}
                    </p>
                  </div>
                  {left !== null && (
                    <span
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium",
                        soon ? "bg-[var(--ky-warning-bg)] text-[var(--ky-warning)]" : "bg-[var(--ky-bg-surface-sunken)] text-[var(--ky-text-secondary)]",
                      )}
                      title={item.expiresAt ? new Date(item.expiresAt).toLocaleString() : undefined}
                    >
                      <Clock3 className="size-3.5" aria-hidden />
                      {left === 0 ? "Deleted today" : `Deleted in ${left} day${left === 1 ? "" : "s"}`}
                    </span>
                  )}
                  {canEdit && (
                    <div className="flex shrink-0 items-center gap-1">
                      <KyraButton
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Restore ${item.name}`}
                        title="Restore"
                        disabled={busy}
                        onClick={() => {
                          setSelected([item.id]);
                          void (async () => {
                            setBusy(true);
                            try {
                              await recyclebinService.restore(accountId, [item.id]);
                              toast.success(`${item.name} restored`);
                              await load();
                            } catch (e) {
                              toast.apiError((e as ApiError)?.message || "Couldn't restore. Try again.");
                            } finally {
                              setBusy(false);
                            }
                          })();
                        }}
                      >
                        <RotateCcw className="size-4" aria-hidden />
                      </KyraButton>
                      <KyraButton variant="ghost" size="icon-sm" aria-label={`Delete ${item.name} forever`} title="Delete forever" disabled={busy} onClick={() => setConfirm({ kind: "delete", ids: [item.id] })}>
                        <Trash2 className="size-4" aria-hidden />
                      </KyraButton>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {status === "ready" && items.length > 0 && (
        <p className="mt-3 flex items-start gap-2 text-xs text-[var(--ky-text-secondary)]">
          <Info className="mt-px size-3.5 shrink-0" aria-hidden />
          Restoring a conversation also brings back its contact if that was deleted with it. Deleting forever can't be undone.
        </p>
      )}

      <Dialog open={Boolean(confirm)} onOpenChange={(open) => !open && !busy && setConfirm(null)}>
        <DialogContent className={WORKSPACE_DIALOG}>
          <DialogHeader>
            <DialogTitle>
              {confirm?.kind === "empty"
                ? "Empty the recycle bin?"
                : confirm?.kind === "delete" && confirm.ids.length === 1
                  ? `Delete ${names.get(confirm.ids[0]) ?? "this record"} forever?`
                  : `Delete ${confirm?.kind === "delete" ? confirm.ids.length : 0} records forever?`}
            </DialogTitle>
            <DialogDescription>
              {confirm?.kind === "empty" ? `All ${items.length} records are deleted for good, with their messages.` : "They are deleted for good, with their messages."} This can't be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="mt-5">
            <KyraButton variant="secondary" onClick={() => setConfirm(null)} disabled={busy}>
              Cancel
            </KyraButton>
            <KyraButton variant="danger-solid" onClick={() => void runConfirm()} loading={busy} loadingText="Deleting…">
              {confirm?.kind === "empty" ? "Empty recycle bin" : "Delete forever"}
            </KyraButton>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
