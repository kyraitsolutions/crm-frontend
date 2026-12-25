import { AlertTriangle, HelpCircle } from "lucide-react";

import { KyraButton } from "@/components/kyra";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

type ConfirmModalProps = {
  isOpen: boolean;
  title?: string;
  description?: string;
  confirmText?: string;
  cancelText?: string;
  loading?: boolean;
  /** danger (default): red button for things that can't be undone; primary for the rest. */
  tone?: "danger" | "primary";
  onConfirm: () => void | Promise<void>;
  onCancel: () => void;
  className?: string;
};

/** A confirm step rendered in place (for flows that hold their own state); otherwise use alertManager. */
export default function ConfirmModal({
  isOpen,
  title = "Confirm action",
  description = "Are you sure you want to continue? This action cannot be undone.",
  confirmText = "Confirm",
  cancelText = "Cancel",
  loading = false,
  tone = "danger",
  onConfirm,
  onCancel,
  className,
}: ConfirmModalProps) {
  const Icon = tone === "danger" ? AlertTriangle : HelpCircle;
  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && !loading && onCancel()}>
      <DialogContent className={cn("gap-0 p-0 sm:max-w-md", className)}>
        <div className="flex items-start gap-3 p-5 pr-12">
          <span className={cn("grid size-10 shrink-0 place-items-center rounded-xl", tone === "danger" ? "bg-ky-warning-bg text-ky-warning" : "bg-ky-info-bg text-ky-info")}>
            <Icon className="size-5" aria-hidden />
          </span>
          <div className="min-w-0 pt-0.5">
            <DialogTitle>{title}</DialogTitle>
            {description ? <DialogDescription className="mt-1 leading-5">{description}</DialogDescription> : <DialogDescription className="sr-only">{title}</DialogDescription>}
          </div>
        </div>
        <div className="flex flex-col-reverse gap-2 border-t border-ky-border px-5 py-3 sm:flex-row sm:justify-end">
          <KyraButton variant="secondary" onClick={onCancel} disabled={loading}>
            {cancelText}
          </KyraButton>
          <KyraButton
            variant={tone === "danger" ? "danger-solid" : "primary"}
            loading={loading}
            onClick={async () => {
              try {
                await onConfirm();
              } catch {
                // The caller shows its own error and decides whether to close.
              }
            }}
          >
            {confirmText}
          </KyraButton>
        </div>
      </DialogContent>
    </Dialog>
  );
}
