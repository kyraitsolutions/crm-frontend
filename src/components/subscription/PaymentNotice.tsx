import { CheckCircle2, XCircle } from "lucide-react";

export type PaymentOutcome = "success" | "failed";

/** Result banner shown after a Razorpay checkout. */
export function PaymentNotice({ outcome, message }: { outcome: PaymentOutcome; message?: string }) {
  const ok = outcome === "success";
  const Icon = ok ? CheckCircle2 : XCircle;
  return (
    <div
      role={ok ? "status" : "alert"}
      className={`flex gap-3 rounded-xl border p-4 ${
        ok
          ? "border-[var(--ky-success)]/30 bg-[var(--ky-success-bg)]"
          : "border-[var(--ky-danger)]/30 bg-[var(--ky-danger-bg)]"
      }`}
    >
      <Icon className={`mt-0.5 size-5 shrink-0 ${ok ? "text-[var(--ky-success)]" : "text-[var(--ky-danger)]"}`} aria-hidden />
      <div>
        <p className={`text-sm font-semibold ${ok ? "text-[var(--ky-success)]" : "text-[var(--ky-danger)]"}`}>
          {ok ? "Payment successful" : "Payment failed"}
        </p>
        <p className="mt-0.5 text-sm text-[var(--ky-text-secondary)]">
          {message || (ok ? "Your subscription is active." : "Update your payment method and try again.")}
        </p>
      </div>
    </div>
  );
}
