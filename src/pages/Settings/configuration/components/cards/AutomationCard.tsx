import { ArrowRight, Filter, MoreHorizontal, Pencil, Send, Trash2, Undo2, Workflow, Zap } from "lucide-react";

import { kyraButtonClass } from "@/components/kyra";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { ACTION_OPTIONS, triggerLabel } from "../../constants/automation.constants";
import type { Automation } from "../../store/automation.store";

type TProps = {
  automation: Automation;
  canEdit: boolean;
  onToggle: (active: boolean) => void;
  onStatusChange: (status: "draft" | "published") => void;
  onEdit: () => void;
  onDelete: () => void;
};

const actionLabel = (type: string) => ACTION_OPTIONS.find((a) => a.value === type)?.label ?? type;

/** One automation: trigger → conditions → actions, with its state and controls. */
export default function AutomationCard({ automation, canEdit, onToggle, onStatusChange, onEdit, onDelete }: TProps) {
  const published = automation.status === "published";
  const running = published && automation.isActive;
  const actions = automation.actions.map((a) => actionLabel(a.type));

  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-2xl border border-[var(--ky-border)] bg-[var(--ky-bg-surface)] p-4">
      <span
        aria-hidden
        className={cn(
          "grid size-10 shrink-0 place-items-center rounded-xl",
          running ? "bg-[var(--ky-primary-subtle)] text-[var(--ky-primary-text)]" : "bg-[var(--ky-bg-surface-sunken)] text-[var(--ky-text-secondary)]",
        )}
      >
        <Workflow className="size-5" />
      </span>

      <div className="min-w-0 flex-1 basis-60">
        <div className="flex flex-wrap items-center gap-2">
          <p className="truncate text-sm font-semibold text-[var(--ky-text)]" title={automation.name}>
            {automation.name}
          </p>
          <span
            className={cn(
              "rounded-full px-2 py-0.5 text-[11px] font-medium",
              !published
                ? "bg-[var(--ky-warning-bg)] text-[var(--ky-warning)]"
                : running
                  ? "bg-ky-success-bg text-ky-success"
                  : "bg-[var(--ky-bg-surface-sunken)] text-[var(--ky-text-secondary)]",
            )}
          >
            {!published ? "Draft" : running ? "Running" : "Paused"}
          </span>
        </div>
        <p className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs text-[var(--ky-text-secondary)]">
          <span className="inline-flex items-center gap-1">
            <Zap className="size-3.5" aria-hidden /> {triggerLabel(automation.trigger)}
          </span>
          {automation.conditions.length > 0 && (
            <span className="inline-flex items-center gap-1">
              · <Filter className="size-3.5" aria-hidden /> {automation.conditions.length} condition{automation.conditions.length === 1 ? "" : "s"}
            </span>
          )}
          {actions.length > 0 && (
            <span className="inline-flex min-w-0 items-center gap-1">
              <ArrowRight className="size-3.5 shrink-0" aria-hidden />
              <span className="truncate">{actions.join(", ")}</span>
            </span>
          )}
        </p>
      </div>

      <div className="ml-auto flex items-center gap-2">
        {published && (
          <label className="flex cursor-pointer items-center gap-2 text-xs text-[var(--ky-text-secondary)]">
            <Switch checked={automation.isActive} onCheckedChange={onToggle} disabled={!canEdit} aria-label={`${automation.isActive ? "Pause" : "Switch on"} ${automation.name}`} />
            <span className="hidden sm:inline">{automation.isActive ? "On" : "Off"}</span>
          </label>
        )}
        {canEdit && (
          <>
            <button type="button" onClick={onEdit} className={kyraButtonClass({ variant: "ghost", size: "icon-sm", className: "text-[var(--ky-text-secondary)]" })} aria-label={`Edit ${automation.name}`} title="Edit">
              <Pencil className="size-4" aria-hidden />
            </button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button type="button" className={kyraButtonClass({ variant: "ghost", size: "icon-sm", className: "text-[var(--ky-text-secondary)]" })} aria-label={`More for ${automation.name}`} title="More">
                  <MoreHorizontal className="size-4" aria-hidden />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48 border-[var(--ky-border)] bg-[var(--ky-bg-surface)] text-[var(--ky-text)]">
                {published ? (
                  <DropdownMenuItem onSelect={() => onStatusChange("draft")}>
                    <Undo2 className="size-4" aria-hidden /> Move to drafts
                  </DropdownMenuItem>
                ) : (
                  <DropdownMenuItem onSelect={() => onStatusChange("published")}>
                    <Send className="size-4" aria-hidden /> Publish
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem onSelect={onEdit}>
                  <Pencil className="size-4" aria-hidden /> Edit
                </DropdownMenuItem>
                <DropdownMenuSeparator className="bg-[var(--ky-border)]" />
                <DropdownMenuItem onSelect={onDelete} className="text-[var(--ky-danger)] focus:bg-[var(--ky-danger-bg)] focus:text-[var(--ky-danger)]">
                  <Trash2 className="size-4" aria-hidden /> Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </>
        )}
      </div>
    </li>
  );
}
