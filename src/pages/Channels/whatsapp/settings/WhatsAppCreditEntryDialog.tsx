import { ExternalLink } from "lucide-react";
import { useEffect, useId, useState } from "react";

import { KyraButton } from "@/components/kyra/kyra-button";
import { KyraDateTimeField } from "@/components/kyra/date-time/kyra-date-time-field";
import { KyraFieldLabel } from "@/components/kyra/kyra-field-label";
import { kyraInputClass } from "@/components/kyra/kyra-field-styles";
import { KyraRadioGroup } from "@/components/kyra/kyra-radio-group";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

import type { TNewCreditEntry } from "./whatsapp-credits.api";

type TKind = TNewCreditEntry["kind"];

/** Symbol for the amount field ("₹", "$"), from the account's billing currency. */
export const currencySymbol = (currency: string) => {
  try {
    return new Intl.NumberFormat(undefined, { style: "currency", currency, currencyDisplay: "narrowSymbol" }).formatToParts(0).find((p) => p.type === "currency")?.value ?? currency;
  } catch {
    return currency;
  }
};

const YEAR_MS = 364 * 86_400_000;

/**
 * Record a top-up paid to Meta, or the balance shown in Meta's Billing Hub (which re-syncs
 * "balance left"). Meta has no API for the balance, so this is how Kyra learns it.
 */
export function WhatsAppCreditEntryDialog({
  open,
  initialKind,
  currency,
  billingHubUrl,
  onClose,
  onSave,
}: {
  open: boolean;
  initialKind: TKind;
  currency: string;
  billingHubUrl: string;
  onClose: () => void;
  onSave: (entry: TNewCreditEntry) => Promise<void>;
}) {
  const ids = { amount: useId(), note: useId(), date: useId() };
  const [kind, setKind] = useState<TKind>(initialKind);
  const [amount, setAmount] = useState("");
  const [at, setAt] = useState<Date | null>(new Date());
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setKind(initialKind);
    setAmount("");
    setAt(new Date());
    setNote("");
    setError(null);
  }, [open, initialKind]);

  const submit = async () => {
    const value = Number(amount.replace(/,/g, ""));
    if (!amount.trim() || !Number.isFinite(value) || value < 0 || (kind === "topup" && value === 0)) {
      setError(kind === "topup" ? "Enter the amount you added (more than 0)." : "Enter the balance shown in Billing Hub.");
      return;
    }
    if (!at) {
      setError("Pick the date.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      // A day in the future isn't allowed; "today" keeps the current time so it counts from now.
      const when = at.getTime() > Date.now() ? new Date() : at;
      await onSave({ kind, amount: Math.round(value * 100) / 100, at: when.toISOString(), note: note.trim() || undefined, currency });
    } catch (err) {
      setError((err as { message?: string })?.message || "Couldn't save. Try again.");
    } finally {
      setSaving(false);
    }
  };

  const isTopUp = kind === "topup";

  return (
    <Dialog open={open} onOpenChange={(next) => !next && !saving && onClose()}>
      <DialogContent className="rounded-2xl sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{isTopUp ? "Add a top-up" : "Update balance from Billing Hub"}</DialogTitle>
          <DialogDescription>
            {isTopUp
              ? "Record money you added to WhatsApp in Meta. Kyra takes Meta's spend off it to show what's left."
              : "Copy the balance shown in Meta's Billing Hub. Kyra counts from this figure, so it corrects any drift."}
          </DialogDescription>
        </DialogHeader>

        <form
          className="space-y-5"
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          <KyraRadioGroup
            label="What are you recording?"
            value={kind}
            onValueChange={setKind}
            options={[
              { value: "topup", label: "Top-up" },
              { value: "balance", label: "Balance from Billing Hub" },
            ]}
          />

          <div className="space-y-1.5">
            <KyraFieldLabel htmlFor={ids.amount} label={isTopUp ? "Amount added" : "Balance shown"} requirement="required" />
            <div className="relative">
              <span className="pointer-events-none absolute inset-y-0 left-3 grid place-items-center text-sm text-[var(--ky-text-secondary)]" aria-hidden>
                {currencySymbol(currency)}
              </span>
              <input
                id={ids.amount}
                inputMode="decimal"
                autoComplete="off"
                value={amount}
                onChange={(e) => setAmount(e.target.value.replace(/[^\d.,]/g, ""))}
                placeholder="0.00"
                aria-invalid={!!error && !amount.trim()}
                className={cn(kyraInputClass, "pl-9 tabular-nums")}
              />
            </div>
            <p className="text-xs text-[var(--ky-text-secondary)]">In {currency}, your WhatsApp billing currency.</p>
          </div>

          <div className="space-y-1.5">
            <KyraFieldLabel htmlFor={ids.date} label={isTopUp ? "Date added" : "Date checked"} requirement="required" />
            <KyraDateTimeField id={ids.date} label={isTopUp ? "Date added" : "Date checked"} value={at} onChange={setAt} showTime={false} min={new Date(Date.now() - YEAR_MS)} max={new Date()} />
          </div>

          <div className="space-y-1.5">
            <KyraFieldLabel htmlFor={ids.note} label="Note" requirement="optional" />
            <input id={ids.note} value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} placeholder={isTopUp ? "e.g. UPI, invoice number" : "e.g. checked before Diwali campaign"} className={kyraInputClass} />
          </div>

          {!isTopUp && (
            <a href={billingHubUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--ky-primary-text)] hover:underline">
              <ExternalLink className="size-4" aria-hidden /> Open Billing Hub to see your balance
            </a>
          )}

          {error && (
            <p role="alert" className="text-sm text-[var(--ky-danger)]">
              {error}
            </p>
          )}

          <DialogFooter className="gap-2 sm:gap-2">
            <KyraButton type="button" variant="secondary" onClick={onClose} disabled={saving}>
              Cancel
            </KyraButton>
            <KyraButton type="submit" loading={saving} loadingText="Saving…">
              {isTopUp ? "Add top-up" : "Update balance"}
            </KyraButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
