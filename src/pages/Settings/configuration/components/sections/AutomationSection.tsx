import { Plus, TriangleAlert, Workflow } from "lucide-react";
import { useEffect, useState } from "react";

import { KyraButton } from "@/components/kyra";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { WORKSPACE_DIALOG } from "@/components/workspace/workspace-editor";
import { cn } from "@/lib/utils";
import { ToastMessageService } from "@/services";
import { useAuthStore } from "@/stores";
import type { ApiError } from "@/types";
import { useAutomationStore, type Automation } from "../../store/automation.store";
import AutomationCard from "../cards/AutomationCard";
import CreateAutomationStepper from "../stepper/CreateAutomationStepper";

// Settings › Configuration › Automations: when something happens (trigger), check the
// conditions, then run the actions. Each one can be paused, published or kept as a draft.

const toast = new ToastMessageService();
const CARD = "rounded-2xl border border-[var(--ky-border)] bg-[var(--ky-bg-surface)]";

export default function AutomationSection({ canEdit }: { canEdit: boolean }) {
  const accountId = useAuthStore((s) => s.accountId);
  const { loading, error, automations, fetchAutomations, isCreating, setIsCreating, startEditing, toggleAutomation, updateStatus, deleteAutomation } = useAutomationStore();
  const [deleting, setDeleting] = useState<Automation | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (accountId) void fetchAutomations(String(accountId));
  }, [accountId, fetchAutomations]);

  const run = async (work: () => Promise<unknown>, done: string) => {
    try {
      await work();
      toast.success(done);
    } catch (e) {
      toast.apiError((e as ApiError)?.message || "Couldn't save the change. Try again.");
    }
  };

  const remove = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      await deleteAutomation(String(accountId), deleting.id);
      toast.success(`${deleting.name} deleted`);
      setDeleting(null);
    } catch (e) {
      toast.apiError((e as ApiError)?.message || "Couldn't delete the automation. Try again.");
    } finally {
      setBusy(false);
    }
  };

  const active = automations.filter((a) => a.isActive && a.status === "published").length;

  return (
    <section aria-labelledby="automations-title">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0 flex-1 basis-72">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ky-primary-text)]">Configuration</p>
          <h1 id="automations-title" className="mt-1 text-xl font-semibold text-[var(--ky-text)]">
            Automations
            {!loading && !error && <span className="ml-2 text-sm font-normal text-[var(--ky-text-secondary)]">{automations.length}</span>}
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-[var(--ky-text-secondary)]">
            When something happens, check the conditions, then act: assign, tag, move stage, create a task or notify.
            {automations.length > 0 && ` ${active} running now.`}
          </p>
        </div>
        {canEdit && !error && (
          <KyraButton onClick={() => setIsCreating(true)}>
            <Plus className="size-4" aria-hidden /> Create automation
          </KyraButton>
        )}
      </div>

      {loading ? (
        <ul className="mt-5 grid gap-3" aria-busy="true" aria-label="Loading automations">
          {[0, 1, 2].map((i) => (
            <li key={i} className={cn(CARD, "flex items-center gap-4 p-4")}>
              <span className="size-10 animate-pulse rounded-xl bg-[var(--ky-bg-surface-sunken)]" />
              <span className="grid flex-1 gap-2">
                <span className="h-4 w-48 animate-pulse rounded-md bg-[var(--ky-bg-surface-sunken)]" />
                <span className="h-3 w-32 animate-pulse rounded-md bg-[var(--ky-bg-surface-sunken)]" />
              </span>
            </li>
          ))}
        </ul>
      ) : error ? (
        <div role="alert" className={cn(CARD, "mt-5 flex flex-col items-center px-6 py-12 text-center")}>
          <span className="grid size-11 place-items-center rounded-xl bg-[var(--ky-warning-bg)] text-[var(--ky-warning)]">
            <TriangleAlert className="size-5" aria-hidden />
          </span>
          <p className="mt-4 text-base font-semibold text-[var(--ky-text)]">Couldn't load your automations</p>
          <p className="mt-1 text-sm text-[var(--ky-text-secondary)]">Check your connection and try again.</p>
          <KyraButton variant="secondary" onClick={() => void fetchAutomations(String(accountId))} className="mt-5">
            Try again
          </KyraButton>
        </div>
      ) : automations.length === 0 ? (
        <div className={cn(CARD, "mt-5 flex flex-col items-center border-dashed px-6 py-12 text-center")}>
          <span className="grid size-11 place-items-center rounded-xl bg-[var(--ky-primary-subtle)] text-[var(--ky-primary-text)]">
            <Workflow className="size-5" aria-hidden />
          </span>
          <p className="mt-4 text-base font-semibold text-[var(--ky-text)]">No automations yet</p>
          <p className="mt-1 max-w-sm text-sm text-[var(--ky-text-secondary)]">For example: when a lead comes from Facebook, assign it to a teammate and create a follow-up task.</p>
          {canEdit && (
            <KyraButton onClick={() => setIsCreating(true)} className="mt-5">
              <Plus className="size-4" aria-hidden /> Create automation
            </KyraButton>
          )}
        </div>
      ) : (
        <ul className="mt-5 grid gap-3" aria-label="Automations">
          {automations.map((automation) => (
            <AutomationCard
              key={automation.id}
              automation={automation}
              canEdit={canEdit}
              onToggle={(on) => void run(() => toggleAutomation(String(accountId), automation.id, on), on ? `${automation.name} switched on` : `${automation.name} paused`)}
              onStatusChange={(status) =>
                void run(() => updateStatus(String(accountId), automation.id, status), status === "published" ? `${automation.name} published` : `${automation.name} moved to drafts`)
              }
              onEdit={() => startEditing(automation)}
              onDelete={() => setDeleting(automation)}
            />
          ))}
        </ul>
      )}

      {isCreating && <CreateAutomationStepper />}

      <Dialog open={!!deleting} onOpenChange={(next) => !next && !busy && setDeleting(null)}>
        <DialogContent className={WORKSPACE_DIALOG}>
          <DialogHeader>
            <DialogTitle>Delete {deleting?.name}?</DialogTitle>
            <DialogDescription>It stops running at once. Records it already changed stay as they are. This can't be undone.</DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <KyraButton variant="secondary" onClick={() => setDeleting(null)} disabled={busy}>
              Keep automation
            </KyraButton>
            <KyraButton variant="danger-solid" onClick={() => void remove()} loading={busy} loadingText="Deleting…">
              Delete automation
            </KyraButton>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
