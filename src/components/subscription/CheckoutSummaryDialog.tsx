import { BadgePercent, CreditCard, Receipt, X } from "lucide-react";
import { useCallback, useEffect, useState, type FormEvent } from "react";

import { KyraButton, kyraInputClass } from "@/components/kyra";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { SubscriptionService } from "@/services/subscription.service";
import type { CheckoutSummary } from "@/types/subscription.type";

/**
 * Order summary before paying: the plan, an offer code (from Kyra's admin › Offers), GST and the
 * total, worked out by the server exactly as the Razorpay order will be charged.
 */

const inr = (amount: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: amount % 1 ? 2 : 0 }).format(amount);

type Props = {
  open: boolean;
  planId: string | null;
  planName: string;
  interval: "monthly" | "yearly";
  paying: boolean;
  onClose: () => void;
  onPay: (couponCode: string | null) => void;
};

export function CheckoutSummaryDialog({ open, planId, planName, interval, paying, onClose, onPay }: Props) {
  const [summary, setSummary] = useState<CheckoutSummary | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [codeError, setCodeError] = useState<string | null>(null);
  const [applying, setApplying] = useState(false);

  const load = useCallback(
    async (couponCode: string | null) => {
      if (!planId) return null;
      const response = await new SubscriptionService().quote(planId, interval, couponCode);
      return (response.data?.doc ?? null) as CheckoutSummary | null;
    },
    [planId, interval],
  );

  useEffect(() => {
    if (!open || !planId) return;
    let alive = true;
    setSummary(null);
    setError(null);
    setCode("");
    setCodeError(null);
    setLoading(true);
    load(null)
      .then((doc) => alive && setSummary(doc))
      .catch((e: { message?: string }) => alive && setError(e?.message || "Couldn't work out the price. Try again."))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [open, planId, load]);

  const applyCode = async (event: FormEvent) => {
    event.preventDefault();
    const value = code.trim().toUpperCase();
    if (!value) return;
    setApplying(true);
    setCodeError(null);
    try {
      setSummary(await load(value));
    } catch (e) {
      setCodeError((e as { message?: string })?.message || "This code can't be used.");
    } finally {
      setApplying(false);
    }
  };

  const removeCode = async () => {
    setCode("");
    setCodeError(null);
    setApplying(true);
    try {
      setSummary(await load(null));
    } finally {
      setApplying(false);
    }
  };

  const row = (label: string, value: string, className?: string) => (
    <div key={label} className={cn("flex items-baseline justify-between gap-4 py-1.5 text-sm", className)}>
      <span className="text-ky-text-secondary">{label}</span>
      <span className="tabular-nums text-ky-text">{value}</span>
    </div>
  );

  return (
    <Dialog open={open} onOpenChange={(next) => !next && !paying && onClose()}>
      <DialogContent className="gap-0 rounded-xl border-ky-border bg-ky-bg-surface p-0 text-ky-text sm:max-w-md">
        <div className="flex items-start gap-3 border-b border-ky-border px-5 py-4">
          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-ky-primary-subtle text-ky-primary-text">
            <Receipt className="size-4" aria-hidden />
          </span>
          <div className="min-w-0">
            <DialogTitle className="text-base font-semibold">Order summary</DialogTitle>
            <DialogDescription className="mt-0.5 text-sm text-ky-text-secondary">
              {planName} · billed {interval === "yearly" ? "yearly" : "monthly"}
            </DialogDescription>
          </div>
        </div>

        <div className="space-y-4 px-5 py-4">
          {loading ? (
            <div className="space-y-2" aria-label="Working out the price">
              <Skeleton className="h-5 w-full" />
              <Skeleton className="h-5 w-3/4" />
              <Skeleton className="h-5 w-1/2" />
            </div>
          ) : error ? (
            <p role="alert" className="rounded-lg bg-ky-danger-bg px-3 py-2 text-sm text-ky-danger">
              {error}
            </p>
          ) : summary ? (
            <>
              <div>
                {summary.lines.map((line) => row(line.quantity > 1 ? `${line.description} × ${line.quantity}` : line.description, inr(line.amount)))}
                {summary.discount && row(summary.discount.label, `− ${inr(summary.discount.amount)}`, "[&>span:last-child]:text-ky-success")}
                {summary.pricesIncludeTax && summary.taxes.length > 0 && row("Taxable value", inr(summary.taxable))}
                {summary.taxes.map((tax) => row(tax.label, inr(tax.amount)))}
                <div className="mt-1 flex items-baseline justify-between border-t border-ky-border pt-3">
                  <span className="text-sm font-semibold">Total</span>
                  <span className="text-lg font-semibold tabular-nums">{inr(summary.total)}</span>
                </div>
                <p className="mt-1 text-xs text-ky-text-secondary">
                  {summary.pricesIncludeTax ? "Prices include GST." : "GST is added to the plan price."} A paid invoice is emailed after payment.
                </p>
              </div>

              {summary.coupon ? (
                <div className="flex items-center gap-2 rounded-lg border border-ky-border bg-ky-success-bg px-3 py-2 text-sm text-ky-success">
                  <BadgePercent className="size-4 shrink-0" aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className="font-semibold">{summary.coupon.code}</span> applied · {summary.coupon.name}
                  </span>
                  <KyraButton variant="ghost" size="icon-sm" aria-label="Remove offer code" onClick={removeCode} disabled={applying || paying}>
                    <X />
                  </KyraButton>
                </div>
              ) : (
                <form onSubmit={applyCode} className="space-y-1.5">
                  <label htmlFor="checkout-offer" className="text-sm font-medium">
                    Offer code <span className="font-normal text-ky-text-secondary">(optional)</span>
                  </label>
                  <div className="flex gap-2">
                    <input
                      id="checkout-offer"
                      value={code}
                      onChange={(e) => {
                        setCode(e.target.value.toUpperCase());
                        setCodeError(null);
                      }}
                      placeholder="e.g. DIWALI20"
                      maxLength={40}
                      autoComplete="off"
                      aria-invalid={Boolean(codeError)}
                      aria-describedby={codeError ? "checkout-offer-error" : undefined}
                      className={cn(kyraInputClass, "h-10 uppercase")}
                    />
                    <KyraButton type="submit" variant="secondary" loading={applying} disabled={!code.trim() || paying}>
                      Apply
                    </KyraButton>
                  </div>
                  {codeError && (
                    <p id="checkout-offer-error" role="alert" className="text-xs text-ky-danger">
                      {codeError}
                    </p>
                  )}
                </form>
              )}
            </>
          ) : null}
        </div>

        <div className="flex flex-col-reverse gap-2 border-t border-ky-border px-5 py-4 sm:flex-row sm:justify-end">
          <KyraButton variant="ghost" onClick={onClose} disabled={paying}>
            Cancel
          </KyraButton>
          <KyraButton
            loading={paying}
            loadingText="Opening payment"
            disabled={!summary || loading || applying}
            onClick={() => onPay(summary?.coupon?.code ?? null)}
          >
            <CreditCard aria-hidden />
            {summary ? `Pay ${inr(summary.total)}` : "Pay"}
          </KyraButton>
        </div>
      </DialogContent>
    </Dialog>
  );
}
