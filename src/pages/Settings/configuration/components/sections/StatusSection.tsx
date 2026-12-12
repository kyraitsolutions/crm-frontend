import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { restrictToParentElement, restrictToVerticalAxis } from "@dnd-kit/modifiers";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical, Info, ListChecks, Lock, Pencil, Plus, Trash2, TriangleAlert } from "lucide-react";
import { useMemo, useState } from "react";

import { KyraButton, kyraButtonClass } from "@/components/kyra";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { WORKSPACE_DIALOG } from "@/components/workspace/workspace-editor";
import { cn } from "@/lib/utils";
import { ToastMessageService } from "@/services";
import type { ApiError } from "@/types";
import { CONFIGURATION_MAP, type TStatusTab } from "../../constants/configuration.constants";
import type { TStatusInput } from "../../services/configuration.service";
import { useConfigurationStore, type ConfigurationItem } from "../../store/configuration.store";
import { StatusDialog, StatusPill } from "../StatusDialog";

// One list for lead and conversation statuses (they were two copies of the same page).
// Drag the handle (or focus it and use ↑ / ↓ then Space) to reorder; the order is saved at once.

const toast = new ToastMessageService();
const ICON_BUTTON = kyraButtonClass({ variant: "ghost", size: "icon-sm", className: "text-[var(--ky-text-secondary)] hover:text-[var(--ky-text)]" });
const CARD = "rounded-2xl border border-[var(--ky-border)] bg-[var(--ky-bg-surface)]";

export default function StatusSection({ tab, canEdit }: { tab: TStatusTab; canEdit: boolean }) {
  const meta = CONFIGURATION_MAP[tab];
  const items = useConfigurationStore((s) => s.lists[tab]?.items);
  const loading = useConfigurationStore((s) => s.loading);
  const error = useConfigurationStore((s) => s.error);
  const { getConfigurations, createConfigurationItem, updateConfigurationItem, deleteConfigurationItem, reorderConfigurationItems } = useConfigurationStore.getState();

  const [dialog, setDialog] = useState<{ editing: ConfigurationItem | null } | null>(null);
  const [deleting, setDeleting] = useState<ConfigurationItem | null>(null);

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));
  const list = useMemo(() => items ?? [], [items]);
  const systemCount = list.filter((item) => item.system).length;

  const submit = async (value: TStatusInput) => {
    if (dialog?.editing) {
      await updateConfigurationItem(dialog.editing._id, value);
      toast.success(`${value.label} saved`);
    } else {
      await createConfigurationItem(value);
      toast.success(`${value.label} added`);
    }
    setDialog(null);
  };

  const dragEnd = async ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    const ids = list.map((item) => item._id);
    const next = arrayMove(ids, ids.indexOf(String(active.id)), ids.indexOf(String(over.id)));
    try {
      await reorderConfigurationItems(next);
    } catch (e) {
      toast.apiError((e as ApiError)?.message || "Couldn't save the new order. Try again.");
    }
  };

  return (
    <section aria-labelledby={`${tab}-title`}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0 flex-1 basis-72">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ky-primary-text)]">Configuration</p>
          <h1 id={`${tab}-title`} className="mt-1 text-xl font-semibold text-[var(--ky-text)]">
            {meta.title}
            {items && <span className="ml-2 text-sm font-normal text-[var(--ky-text-secondary)]">{list.length}</span>}
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-[var(--ky-text-secondary)]">{meta.description}</p>
        </div>
        {canEdit && items && (
          <KyraButton onClick={() => setDialog({ editing: null })} disabled={list.length >= 50} title={list.length >= 50 ? "Up to 50 statuses" : undefined}>
            <Plus className="size-4" aria-hidden /> Add status
          </KyraButton>
        )}
      </div>

      {!items && loading ? (
        <ul className={cn(CARD, "mt-5 divide-y divide-[var(--ky-border)]")} aria-busy="true" aria-label={`Loading ${meta.title.toLowerCase()}`}>
          {[0, 1, 2, 3].map((i) => (
            <li key={i} className="flex items-center gap-4 px-4 py-4">
              <span className="h-6 w-28 animate-pulse rounded-full bg-[var(--ky-bg-surface-sunken)]" />
              <span className="h-4 w-20 animate-pulse rounded-md bg-[var(--ky-bg-surface-sunken)]" />
            </li>
          ))}
        </ul>
      ) : !items && error ? (
        <div role="alert" className={cn(CARD, "mt-5 flex flex-col items-center px-6 py-12 text-center")}>
          <span className="grid size-11 place-items-center rounded-xl bg-[var(--ky-warning-bg)] text-[var(--ky-warning)]">
            <TriangleAlert className="size-5" aria-hidden />
          </span>
          <p className="mt-4 text-base font-semibold text-[var(--ky-text)]">Couldn't load the statuses</p>
          <p className="mt-1 text-sm text-[var(--ky-text-secondary)]">Check your connection and try again.</p>
          <KyraButton variant="secondary" onClick={() => void getConfigurations()} className="mt-5">
            Try again
          </KyraButton>
        </div>
      ) : list.length === 0 ? (
        <div className={cn(CARD, "mt-5 flex flex-col items-center border-dashed px-6 py-12 text-center")}>
          <span className="grid size-11 place-items-center rounded-xl bg-[var(--ky-primary-subtle)] text-[var(--ky-primary-text)]">
            <ListChecks className="size-5" aria-hidden />
          </span>
          <p className="mt-4 text-base font-semibold text-[var(--ky-text)]">No statuses yet</p>
          <p className="mt-1 text-sm text-[var(--ky-text-secondary)]">Add the first {meta.noun} status to start tracking progress.</p>
        </div>
      ) : (
        <>
          <div className={cn(CARD, "mt-5 overflow-hidden")}>
            <div className="hidden grid-cols-[32px_minmax(0,1fr)_minmax(0,180px)_96px_80px] items-center gap-3 border-b border-[var(--ky-border)] bg-[var(--ky-bg-surface-sunken)] px-4 py-2.5 text-xs font-medium text-[var(--ky-text-secondary)] sm:grid">
              {/* An empty cell above the drag handles (a sr-only span left the grid and shifted the columns). */}
              <span aria-hidden />
              <span>Status</span>
              <span>Key</span>
              <span>Type</span>
              <span className="text-right">{canEdit ? "Actions" : ""}</span>
            </div>
            <DndContext sensors={sensors} collisionDetection={closestCenter} modifiers={[restrictToVerticalAxis, restrictToParentElement]} onDragEnd={(e) => void dragEnd(e)}>
              <SortableContext items={list.map((item) => item._id)} strategy={verticalListSortingStrategy}>
                <ul aria-label={meta.title} className="divide-y divide-[var(--ky-border)]">
                  {list.map((item, index) => (
                    <StatusRow key={item._id} item={item} position={index + 1} canEdit={canEdit} onEdit={() => setDialog({ editing: item })} onDelete={() => setDeleting(item)} />
                  ))}
                </ul>
              </SortableContext>
            </DndContext>
          </div>
          <p className="mt-3 flex items-start gap-2 text-xs text-[var(--ky-text-secondary)]">
            <Info className="mt-px size-3.5 shrink-0" aria-hidden />
            <span>
              {canEdit ? "Drag ⠿ to change the order everywhere the list appears. " : ""}
              {systemCount > 0 ? "System statuses can be renamed and recoloured, but not deleted." : ""}
            </span>
          </p>
        </>
      )}

      <StatusDialog
        open={!!dialog}
        noun={meta.noun}
        editing={dialog?.editing ?? null}
        others={list.filter((item) => item._id !== dialog?.editing?._id)}
        onClose={() => setDialog(null)}
        onSubmit={submit}
      />
      <DeleteStatus
        item={deleting}
        onClose={() => setDeleting(null)}
        onConfirm={async (item) => {
          await deleteConfigurationItem(item._id);
          toast.success(`${item.label} deleted`);
          setDeleting(null);
        }}
      />
    </section>
  );
}

function StatusRow({ item, position, canEdit, onEdit, onDelete }: { item: ConfigurationItem; position: number; canEdit: boolean; onEdit: () => void; onDelete: () => void }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: item._id, disabled: !canEdit });
  const locked = item.system || item.deletable === false;

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn(
        "grid grid-cols-[32px_minmax(0,1fr)_auto] items-center gap-3 bg-[var(--ky-bg-surface)] px-4 py-3.5 sm:grid-cols-[32px_minmax(0,1fr)_minmax(0,180px)_96px_80px]",
        isDragging && "relative z-10 shadow-lg ring-1 ring-[var(--ky-primary)]",
      )}
    >
      {canEdit ? (
        <button
          ref={setActivatorNodeRef}
          type="button"
          className="grid size-8 cursor-grab touch-none place-items-center rounded-lg text-[var(--ky-text-secondary)] outline-none hover:bg-[var(--ky-bg-surface-sunken)] hover:text-[var(--ky-text)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)] active:cursor-grabbing"
          aria-label={`Move ${item.label}, position ${position}`}
          {...attributes}
          {...listeners}
        >
          <GripVertical className="size-4" aria-hidden />
        </button>
      ) : (
        <span className="text-center text-xs tabular-nums text-[var(--ky-text-secondary)]">{position}</span>
      )}

      <div className="min-w-0">
        <StatusPill label={item.label} color={item.color} />
        <p className="mt-1 truncate font-mono text-[11px] text-[var(--ky-text-secondary)] sm:hidden">{item.key}</p>
      </div>

      <code className="hidden truncate font-mono text-xs text-[var(--ky-text-secondary)] sm:block" title={item.key}>
        {item.key}
      </code>

      <span className="hidden sm:block">
        {item.system ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-[var(--ky-bg-surface-sunken)] px-2 py-0.5 text-xs font-medium text-[var(--ky-text-secondary)]">
            <Lock className="size-3" aria-hidden /> System
          </span>
        ) : (
          <span className="inline-flex rounded-full bg-[var(--ky-primary-subtle)] px-2 py-0.5 text-xs font-medium text-[var(--ky-primary-text)]">Custom</span>
        )}
      </span>

      <span className="flex items-center justify-end gap-1">
        {canEdit && item.editable !== false && (
          <button type="button" onClick={onEdit} className={ICON_BUTTON} aria-label={`Edit ${item.label}`} title="Edit">
            <Pencil className="size-4" aria-hidden />
          </button>
        )}
        {canEdit && !locked && (
          <button type="button" onClick={onDelete} className={cn(ICON_BUTTON, "hover:bg-[var(--ky-danger-bg)] hover:text-[var(--ky-danger)]")} aria-label={`Delete ${item.label}`} title="Delete">
            <Trash2 className="size-4" aria-hidden />
          </button>
        )}
      </span>
    </li>
  );
}

function DeleteStatus({ item, onClose, onConfirm }: { item: ConfigurationItem | null; onClose: () => void; onConfirm: (item: ConfigurationItem) => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const confirm = async () => {
    if (!item) return;
    setBusy(true);
    setError("");
    try {
      await onConfirm(item);
    } catch (e) {
      setError((e as ApiError)?.message || "Couldn't delete the status. Try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      open={!!item}
      onOpenChange={(next) => {
        if (!next && !busy) {
          setError("");
          onClose();
        }
      }}
    >
      <DialogContent className={WORKSPACE_DIALOG}>
        <DialogHeader>
          <DialogTitle>Delete {item?.label}?</DialogTitle>
          <DialogDescription>Records that already have this status keep it, but it can't be picked any more. This can't be undone.</DialogDescription>
        </DialogHeader>
        {error && (
          <p role="alert" className="rounded-xl bg-[var(--ky-danger-bg)] px-3 py-2.5 text-sm text-[var(--ky-danger)]">
            {error}
          </p>
        )}
        <DialogFooter className="gap-2">
          <KyraButton variant="secondary" onClick={onClose} disabled={busy}>
            Keep status
          </KyraButton>
          <KyraButton variant="danger-solid" onClick={() => void confirm()} loading={busy} loadingText="Deleting…">
            Delete status
          </KyraButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
