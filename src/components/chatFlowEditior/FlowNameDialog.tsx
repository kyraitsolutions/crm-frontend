import { useEffect, useState } from "react";

import { KyraButton, KyraFieldLabel, kyraInputClass } from "@/components/kyra";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { DIALOG } from "@/pages/EmailMarketing/ui/email-ui";

/** Name (or rename) a flow. Asked before the first save. */
export default function FlowNameDialog({ open, initialName, saving, onClose, onSave }: { open: boolean; initialName: string; saving?: boolean; onClose: () => void; onSave: (name: string) => void }) {
  const [name, setName] = useState(initialName);
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName(initialName);
    setTouched(false);
  }, [open, initialName]);

  const error = !name.trim() ? "Give the flow a name" : name.trim().length > 120 ? "Use up to 120 characters" : "";
  const submit = () => {
    setTouched(true);
    if (!error) onSave(name.trim());
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && !saving && onClose()}>
      <DialogContent className={cn(DIALOG, "sm:max-w-md")}>
        <DialogHeader>
          <DialogTitle>{initialName ? "Rename flow" : "Name your flow"}</DialogTitle>
          <DialogDescription>Shown when you pick a flow for a chatbot or WhatsApp auto-reply.</DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <KyraFieldLabel htmlFor="flow-name" requirement="required" label="Flow name" />
          <input
            id="flow-name"
            autoFocus
            value={name}
            maxLength={140}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Lead capture"
            aria-invalid={touched && !!error}
            aria-describedby={touched && error ? "flow-name-error" : undefined}
            className={cn(kyraInputClass, "mt-1.5")}
          />
          {touched && error && (
            <p id="flow-name-error" className="mt-1.5 text-xs text-[var(--ky-danger)]">
              {error}
            </p>
          )}
          <DialogFooter className="mt-5">
            <KyraButton type="button" variant="secondary" onClick={onClose} disabled={saving}>
              Cancel
            </KyraButton>
            <KyraButton type="submit" loading={saving} loadingText="Saving…">
              {initialName ? "Save name" : "Continue"}
            </KyraButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
