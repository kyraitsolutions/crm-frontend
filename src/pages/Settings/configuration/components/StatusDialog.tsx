import { Check, Lock, Tag } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";

import { KyraButton, kyraInputClass } from "@/components/kyra";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { WORKSPACE_DIALOG } from "@/components/workspace/workspace-editor";
import { cn } from "@/lib/utils";
import { AuthField } from "@/pages/Auth/components/form/auth-field";
import type { ApiError } from "@/types";
import { STATUS_COLORS, statusKeyFrom } from "../constants/configuration.constants";
import type { TStatusInput } from "../services/configuration.service";
import type { ConfigurationItem } from "../store/configuration.store";

// Add / edit a status: name, colour (swatches or any #RRGGBB) and a live preview.
// The key is made from the name when the status is created and never changes after that,
// because leads, filters and automations store it.

const HEX = /^#[0-9a-fA-F]{6}$/;

export const validateStatus = (value: TStatusInput, others: ConfigurationItem[]) => {
  const errors: { label?: string; color?: string } = {};
  const label = value.label.trim();
  if (!label) errors.label = "Enter a status name.";
  else if (label.length > 40) errors.label = "Keep the name under 40 characters.";
  else if (!statusKeyFrom(label)) errors.label = "Use letters or numbers in the name.";
  else if (others.some((item) => item.label.trim().toLowerCase() === label.toLowerCase())) errors.label = "A status with this name already exists.";
  if (!HEX.test(value.color)) errors.color = "Enter a colour like #22C55E.";
  return errors;
};

export function StatusPill({ label, color }: { label: string; color?: string }) {
  const tone = color && HEX.test(color) ? color : "#64748B";
  return (
    <span
      className="inline-flex max-w-full items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium"
      style={{ backgroundColor: `${tone}1F`, color: tone }}
    >
      <span aria-hidden className="size-2 shrink-0 rounded-full" style={{ backgroundColor: tone }} />
      <span className="truncate">{label}</span>
    </span>
  );
}

type TProps = {
  open: boolean;
  noun: string;
  /** The status being edited; null to add one. */
  editing: ConfigurationItem | null;
  /** The other statuses in the list (names must be unique). */
  others: ConfigurationItem[];
  onClose: () => void;
  onSubmit: (value: TStatusInput) => Promise<void>;
};

export function StatusDialog({ open, noun, editing, others, onClose, onSubmit }: TProps) {
  const [label, setLabel] = useState("");
  const [color, setColor] = useState(STATUS_COLORS[0]);
  const [hex, setHex] = useState(STATUS_COLORS[0]);
  const [errors, setErrors] = useState<{ label?: string; color?: string; form?: string }>({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    const start = editing?.color && HEX.test(editing.color) ? editing.color.toUpperCase() : STATUS_COLORS[others.length % STATUS_COLORS.length];
    setLabel(editing?.label ?? "");
    setColor(start);
    setHex(start);
    setErrors({});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, editing]);

  const pick = (next: string) => {
    setColor(next);
    setHex(next);
    setErrors((e) => ({ ...e, color: undefined }));
  };

  const key = editing?.key ?? statusKeyFrom(label);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const value = { label: label.trim(), color: color.toUpperCase() };
    const problems = validateStatus(value, others);
    setErrors(problems);
    if (problems.label || problems.color) return;
    setBusy(true);
    try {
      await onSubmit(value);
    } catch (error) {
      const err = error as ApiError & { status?: number };
      const message = err?.message || "Couldn't save the status. Try again.";
      if (err?.status === 409 || /name|label/i.test(message)) setErrors({ label: message });
      else setErrors({ form: message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !next && !busy && onClose()}>
      <DialogContent className={WORKSPACE_DIALOG}>
        <DialogHeader>
          <DialogTitle>{editing ? "Edit status" : `Add ${noun} status`}</DialogTitle>
          <DialogDescription>
            {editing?.system ? "A system status: you can rename it and change its colour." : "Pick a short name your team will recognise at a glance."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={submit} noValidate className="grid gap-5">
          <div>
            <AuthField
              id="status-name"
              icon={<Tag />}
              label="Status name"
              requirement="required"
              value={label}
              maxLength={40}
              autoFocus
              autoComplete="off"
              placeholder="e.g. Follow up"
              error={errors.label}
              onChange={(e) => {
                setLabel(e.target.value);
                setErrors((x) => ({ ...x, label: undefined }));
              }}
            />
            <p className="mt-1.5 flex items-center gap-1.5 text-xs text-[var(--ky-text-secondary)]">
              {editing && <Lock className="size-3" aria-hidden />}
              Saved as <code className="rounded bg-[var(--ky-bg-surface-sunken)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--ky-text)]">{key || "status_key"}</code>
              {editing ? "· can't be changed" : ""}
            </p>
          </div>

          <fieldset>
            <legend className="text-sm font-medium text-[var(--ky-text)]">Colour</legend>
            <div role="radiogroup" aria-label="Status colour" className="mt-2 flex flex-wrap gap-2">
              {STATUS_COLORS.map((swatch) => {
                const selected = swatch === color.toUpperCase();
                return (
                  <button
                    key={swatch}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    aria-label={swatch}
                    onClick={() => pick(swatch)}
                    className={cn(
                      "grid size-8 place-items-center rounded-full outline-none ring-offset-2 ring-offset-[var(--ky-bg-surface)] transition focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]",
                      selected && "ring-2 ring-[var(--ky-text)]",
                    )}
                    style={{ backgroundColor: swatch }}
                  >
                    {selected && <Check className="size-4 text-white" aria-hidden />}
                  </button>
                );
              })}
            </div>
            <div className="mt-3 flex items-center gap-2">
              <span aria-hidden className="size-10 shrink-0 rounded-[10px] border border-[var(--ky-border)]" style={{ backgroundColor: HEX.test(hex) ? hex : "transparent" }} />
              <div className="w-36">
                <label htmlFor="status-hex" className="sr-only">Custom colour</label>
                <input
                  id="status-hex"
                  value={hex}
                  maxLength={7}
                  spellCheck={false}
                  aria-invalid={!!errors.color || undefined}
                  aria-describedby={errors.color ? "status-hex-error" : undefined}
                  onChange={(e) => {
                    const next = (e.target.value.startsWith("#") ? e.target.value : `#${e.target.value}`).toUpperCase();
                    setHex(next);
                    if (HEX.test(next)) setColor(next);
                    setErrors((x) => ({ ...x, color: undefined }));
                  }}
                  onBlur={() => !HEX.test(hex) && setErrors((x) => ({ ...x, color: "Enter a colour like #22C55E." }))}
                  className={cn(kyraInputClass, "font-mono uppercase")}
                />
              </div>
            </div>
            {errors.color && (
              <p id="status-hex-error" className="mt-1.5 text-xs text-ky-danger">
                {errors.color}
              </p>
            )}
          </fieldset>

          <div className="flex items-center justify-between gap-3 rounded-xl bg-[var(--ky-bg-surface-sunken)] px-3 py-2.5">
            <span className="text-xs text-[var(--ky-text-secondary)]">Preview</span>
            <StatusPill label={label.trim() || "Status name"} color={color} />
          </div>

          {errors.form && (
            <p role="alert" className="rounded-xl bg-[var(--ky-danger-bg)] px-3 py-2.5 text-sm text-[var(--ky-danger)]">
              {errors.form}
            </p>
          )}

          <DialogFooter className="gap-2">
            <KyraButton variant="secondary" onClick={onClose} disabled={busy}>
              Cancel
            </KyraButton>
            <KyraButton type="submit" loading={busy} loadingText="Saving…">
              {editing ? "Save status" : "Add status"}
            </KyraButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
