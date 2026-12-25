import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { CalendarClock, CreditCard, Crown, ExternalLink, FileText, Gauge, Receipt, Sparkles } from "lucide-react";

import DataLoader from "@/components/Loader/data-loader";
import { KyraButton } from "@/components/kyra";
import { PaymentNotice, type PaymentOutcome } from "@/components/subscription/PaymentNotice";
import { UsageMeter } from "@/components/subscription/UsageMeter";
import { BILLING_ROLES, FEATURE, FEATURE_LABELS } from "@/constants/subscription.constant";
import { useSubscription } from "@/hooks/useSubscription";
import { cn } from "@/lib/utils";
import { ToastMessageService } from "@/services";
import { SubscriptionService } from "@/services/subscription.service";
import { useAuthStore } from "@/stores";
import { alertManager } from "@/stores/alert.store";
import type {
  ClientInvoice,
  OrganizationSubscriptionSnapshot,
  SubscriptionPaymentRecord,
  SubscriptionPaymentSummary,
  SubscriptionStatus,
} from "@/types/subscription.type";

const CARD = "rounded-2xl border border-[var(--ky-border)] bg-[var(--ky-bg-surface)]";
const CARD_TITLE = "text-[15px] font-semibold text-[var(--ky-text)]";
const MUTED = "text-sm text-[var(--ky-text-secondary)]";
const BUTTON_PRIMARY =
  "inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[var(--ky-brand-solid)] px-4 text-sm font-medium text-[var(--ky-brand-on-solid)] hover:opacity-90";

const STATUS: Record<SubscriptionStatus, { label: string; className: string }> = {
  active: { label: "Active", className: "bg-[var(--ky-success-bg)] text-[var(--ky-success)]" },
  trialing: { label: "Trial", className: "bg-[var(--ky-info-bg)] text-[var(--ky-info)]" },
  past_due: { label: "Payment due", className: "bg-[var(--ky-warning-bg)] text-[var(--ky-warning)]" },
  canceled: { label: "Cancelled", className: "bg-[var(--ky-danger-bg)] text-[var(--ky-danger)]" },
  expired: { label: "Expired", className: "bg-[var(--ky-danger-bg)] text-[var(--ky-danger)]" },
};

export const formatDate = (value?: string | null) => {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
};

/** The short line next to the status badge: when the plan renews, ends or ran out. */
export const periodText = (subscription: OrganizationSubscriptionSnapshot) => {
  const billing = subscription.billing;
  const periodEnd = formatDate(billing?.currentPeriodEnd);
  if (subscription.isTrial || subscription.status === "trialing") {
    const days = subscription.trial?.daysRemaining;
    const trialEnd = formatDate(subscription.trial?.trialEndAt);
    if (typeof days === "number") return `${days} ${days === 1 ? "day" : "days"} left in trial`;
    return trialEnd ? `Trial ends ${trialEnd}` : "Free trial";
  }
  if (subscription.status === "past_due") return "Payment is overdue";
  if (subscription.status === "canceled" || subscription.status === "expired") {
    return periodEnd ? `Ended ${periodEnd}` : "No active plan";
  }
  if (!periodEnd) return null;
  return billing?.cancelAtPeriodEnd ? `Ends ${periodEnd}` : `Renews ${periodEnd}`;
};

const money = (currency: string | undefined, amount: number | undefined) =>
  `${currency === "INR" || !currency ? "₹" : `${currency} `}${Number(amount || 0).toLocaleString("en-IN")}`;

const MySubscriptionPage = () => {
  const { user } = useAuthStore((state) => state);
  const { subscription, loading, refresh } = useSubscription();
  const location = useLocation();
  const payment = (location.state as { payment?: PaymentOutcome } | null)?.payment;
  const canBill = BILLING_ROLES.includes(String(user?.role?.name || "").toUpperCase());
  const [payments, setPayments] = useState<SubscriptionPaymentRecord[]>([]);
  const [summary, setSummary] = useState<SubscriptionPaymentSummary | null>(null);
  const [invoices, setInvoices] = useState<ClientInvoice[]>([]);
  const [opening, setOpening] = useState<string | null>(null);

  useEffect(() => {
    if (!canBill) return;
    let live = true;
    new SubscriptionService()
      .getPayments()
      .then((response) => {
        if (!live) return;
        setPayments(response.data?.docs || []);
        setSummary((response.data as { summary?: SubscriptionPaymentSummary })?.summary || null);
      })
      .catch(() => {
        // Members without billing access get a 403 here; the page still works without history.
      });
    new SubscriptionService()
      .getInvoices()
      .then((response) => live && setInvoices((response.data?.docs as ClientInvoice[]) || []))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [canBill]);

  /** Opens the invoice in a new tab, where it can be printed or saved as PDF. */
  const openInvoice = async (invoice: ClientInvoice) => {
    // Open the tab inside the click, or the browser's pop-up blocker stops it.
    const tab = window.open("", "_blank");
    setOpening(invoice.id);
    try {
      const blob = await new SubscriptionService().getInvoiceHtml(invoice.id);
      const url = URL.createObjectURL(new Blob([blob], { type: "text/html" }));
      if (tab) tab.location.href = url;
      else window.location.assign(url);
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (error) {
      tab?.close();
      new ToastMessageService().error((error as { message?: string })?.message || "Couldn't open the invoice.");
    } finally {
      setOpening(null);
    }
  };

  const INVOICE_STATUS: Record<string, { label: string; className: string }> = {
    paid: { label: "Paid", className: "bg-[var(--ky-success-bg)] text-[var(--ky-success)]" },
    issued: { label: "Due", className: "bg-[var(--ky-info-bg)] text-[var(--ky-info)]" },
    overdue: { label: "Overdue", className: "bg-[var(--ky-warning-bg)] text-[var(--ky-warning)]" },
    void: { label: "Cancelled", className: "bg-[var(--ky-bg-surface-sunken)] text-[var(--ky-text-secondary)]" },
  };

  const cancel = () => {
    alertManager.show({
      type: "warning",
      title: "Cancel renewal?",
      message: "Your plan stays active until the end of this billing period, then it won't renew.",
      confirmText: "Cancel renewal",
      onConfirm: async () => {
        const toast = new ToastMessageService();
        try {
          await new SubscriptionService().cancel();
          await refresh();
          toast.success("Your plan won't renew after this period");
        } catch (error) {
          toast.error((error as { message?: string })?.message || "Couldn't cancel the renewal");
        }
      },
    });
  };

  const header = (
    <div>
      <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ky-primary-text)]">Billing</p>
      <h1 className="mt-1 text-xl font-semibold text-[var(--ky-text)]">My plan</h1>
      <p className={cn("mt-1", MUTED)}>Review your subscription and current usage.</p>
    </div>
  );

  if (loading) {
    return <DataLoader className="h-[calc(100vh-180px)]" />;
  }

  if (!subscription) {
    return (
      <div className="mx-auto w-full max-w-5xl space-y-6">
        {header}
        <div className={cn(CARD, "flex flex-col items-center gap-3 px-6 py-12 text-center")}>
          <span className="grid size-11 place-items-center rounded-xl bg-[var(--ky-primary-subtle)] text-[var(--ky-primary-text)]">
            <Crown className="size-5" aria-hidden />
          </span>
          <p className={CARD_TITLE}>No plan yet</p>
          <p className={MUTED}>Pick a plan to unlock your workspace limits.</p>
          <Link to="/dashboard/settings/subscription" className={BUTTON_PRIMARY}>
            View plans
          </Link>
        </div>
      </div>
    );
  }

  const usage = subscription.usage ?? ({} as Partial<OrganizationSubscriptionSnapshot["usage"]>);
  const limits = subscription.limits ?? ({} as Partial<OrganizationSubscriptionSnapshot["limits"]>);
  const features = subscription.features ?? {};
  const status = STATUS[subscription.status] ?? STATUS.active;
  const period = periodText(subscription);
  const interval = subscription.billing?.interval;

  const meters = [
    { label: "Emails", used: usage.emails, limit: limits.emailsPerMonth },
    { label: "WhatsApp messages", used: usage.whatsappMessages, limit: limits.whatsappMessagesPerMonth },
    { label: "Team seats", used: usage.teamMembers, limit: limits.teamMembers },
    { label: "Leads", used: usage.leads, limit: limits.leadsPerMonth },
    { label: "AI conversations", used: usage.aiConversations, limit: limits.aiConversationsPerMonth },
    { label: "Chatbots", used: usage.chatbots, limit: limits.chatbots },
    { label: "Webhooks", used: usage.webhooks, limit: limits.webhooks },
  ].filter((meter) => typeof meter.limit === "number");

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6">
      {header}

      {payment && <PaymentNotice outcome={payment} />}

      <section aria-labelledby="plan-title" className={cn(CARD, "p-5 sm:p-6")}>
        <div className="flex flex-wrap items-start gap-4">
          <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-[var(--ky-primary-subtle)] text-[var(--ky-primary-text)]">
            <Crown className="size-5" aria-hidden />
          </span>
          <div className="mr-auto min-w-0">
            <h2 id="plan-title" className="text-lg font-semibold text-[var(--ky-text)]">
              {subscription.plan?.name ? `${subscription.plan.name} plan` : "Your plan"}
            </h2>
            <div className="mt-1.5 flex flex-wrap items-center gap-2">
              <span className={cn("rounded-md px-2 py-0.5 text-xs font-semibold", status.className)}>{status.label}</span>
              {period && (
                <span className={cn("inline-flex items-center gap-1.5", MUTED)}>
                  <CalendarClock className="size-3.5" aria-hidden />
                  {period}
                </span>
              )}
              {interval && <span className={MUTED}>Billed {interval}</span>}
            </div>
          </div>
          <div className="flex w-full flex-wrap items-center gap-3 sm:w-auto">
            <Link to="/dashboard/settings/subscription" className={BUTTON_PRIMARY}>
              <Sparkles className="size-4" aria-hidden />
              Manage plan
            </Link>
            {canBill && subscription.isActive && !subscription.billing?.cancelAtPeriodEnd && (
              <button
                type="button"
                onClick={cancel}
                className="text-sm font-medium text-[var(--ky-text-secondary)] underline-offset-4 hover:text-[var(--ky-text)] hover:underline"
              >
                Cancel renewal
              </button>
            )}
          </div>
        </div>
      </section>

      <section aria-labelledby="usage-title" className={cn(CARD, "p-5 sm:p-6")}>
        <div className="mb-5 flex items-center gap-2">
          <Gauge className="size-4 text-[var(--ky-text-secondary)]" aria-hidden />
          <h2 id="usage-title" className={CARD_TITLE}>
            Usage this month
          </h2>
        </div>
        {meters.length ? (
          <div className="grid gap-x-10 gap-y-6 md:grid-cols-2">
            {meters.map((meter) => (
              <UsageMeter key={meter.label} label={meter.label} used={meter.used} limit={meter.limit} />
            ))}
          </div>
        ) : (
          <p className={MUTED}>Usage shows here once your plan has limits.</p>
        )}
      </section>

      <section aria-labelledby="features-title" className={cn(CARD, "p-5 sm:p-6")}>
        <h2 id="features-title" className={cn(CARD_TITLE, "mb-4")}>
          What's included
        </h2>
        <ul className="grid gap-2 sm:grid-cols-2">
          {Object.values(FEATURE).map((key) => {
            const included = Boolean(features[key]);
            return (
              <li
                key={key}
                className="flex items-center justify-between gap-3 rounded-lg border border-[var(--ky-border)] px-3 py-2.5 text-sm"
              >
                <span className="text-[var(--ky-text)]">{FEATURE_LABELS[key]}</span>
                <span
                  className={cn(
                    "rounded-md px-2 py-0.5 text-xs font-medium",
                    included
                      ? "bg-[var(--ky-success-bg)] text-[var(--ky-success)]"
                      : "bg-[var(--ky-bg-surface-sunken)] text-[var(--ky-text-secondary)]",
                  )}
                >
                  {included ? (key === FEATURE.WHATSAPP_AI_AGENT ? "Premium" : "Included") : "Locked"}
                </span>
              </li>
            );
          })}
        </ul>
      </section>

      {canBill && (
        <section aria-labelledby="invoices-title" className={cn(CARD, "overflow-hidden")}>
          <div className="flex items-center gap-2 border-b border-[var(--ky-border)] px-5 py-4 sm:px-6">
            <FileText className="size-4 text-[var(--ky-text-secondary)]" aria-hidden />
            <h2 id="invoices-title" className={CARD_TITLE}>
              Invoices
            </h2>
          </div>
          {invoices.length === 0 ? (
            <div className="flex items-center gap-3 px-5 py-6 sm:px-6">
              <FileText className="size-4 text-[var(--ky-text-secondary)]" aria-hidden />
              <p className={MUTED}>No invoices yet. A paid invoice is emailed after every payment and listed here.</p>
            </div>
          ) : (
            <ul className="divide-y divide-[var(--ky-border)]">
              {invoices.map((invoice) => {
                const status = INVOICE_STATUS[invoice.displayStatus] ?? { label: invoice.displayStatus, className: "bg-[var(--ky-bg-surface-sunken)] text-[var(--ky-text-secondary)]" };
                return (
                  <li key={invoice.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-4 text-sm sm:px-6">
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-center gap-2 font-medium text-[var(--ky-text)]">
                        <span className="font-mono text-[13px]">{invoice.number || "Invoice"}</span>
                        <span className={cn("rounded-md px-2 py-0.5 text-xs font-medium", status.className)}>{status.label}</span>
                      </p>
                      <p className="mt-0.5 truncate text-xs text-[var(--ky-text-secondary)]">
                        {formatDate(invoice.issueDate) ?? "—"}
                        {invoice.description ? ` · ${invoice.description}` : ""}
                      </p>
                    </div>
                    <span className="font-semibold tabular-nums text-[var(--ky-text)]">{money(invoice.currency, invoice.total)}</span>
                    <div className="flex gap-2">
                      {invoice.payUrl && (
                        <KyraButton asChild size="sm">
                          <a href={invoice.payUrl} target="_blank" rel="noopener noreferrer">
                            <CreditCard aria-hidden /> Pay
                          </a>
                        </KyraButton>
                      )}
                      <KyraButton variant="secondary" size="sm" loading={opening === invoice.id} onClick={() => openInvoice(invoice)}>
                        <ExternalLink aria-hidden /> View
                      </KyraButton>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      {canBill && (
        <section aria-labelledby="payments-title" className={cn(CARD, "overflow-hidden")}>
          <div className="flex items-center gap-2 border-b border-[var(--ky-border)] px-5 py-4 sm:px-6">
            <Receipt className="size-4 text-[var(--ky-text-secondary)]" aria-hidden />
            <h2 id="payments-title" className={CARD_TITLE}>
              Payment history
            </h2>
          </div>
          {summary && (
            <dl className="grid grid-cols-3 gap-2 border-b border-[var(--ky-border)] p-5 sm:gap-3 sm:px-6">
              {[
                ["Total paid", money(summary.currency, summary.totalRevenue)],
                ["This month", money(summary.currency, summary.thisMonthRevenue)],
                ["Payments", String(summary.capturedCount ?? 0)],
              ].map(([label, value]) => (
                <div key={label} className="min-w-0 rounded-lg bg-[var(--ky-bg-surface-sunken)] p-3">
                  <dt className="truncate text-xs text-[var(--ky-text-secondary)]">{label}</dt>
                  <dd className="mt-1 font-semibold tabular-nums text-[var(--ky-text)]">{value}</dd>
                </div>
              ))}
            </dl>
          )}
          {payments.length === 0 ? (
            <div className="flex items-center gap-3 px-5 py-6 sm:px-6">
              <CreditCard className="size-4 text-[var(--ky-text-secondary)]" aria-hidden />
              <p className={MUTED}>No payments yet.</p>
            </div>
          ) : (
            <>
              <table className="hidden w-full text-sm md:table">
                <thead className="bg-[var(--ky-bg-surface-sunken)] text-left text-xs text-[var(--ky-text-secondary)]">
                  <tr>
                    <th className="px-6 py-2.5 font-medium">Date</th>
                    <th className="px-3 py-2.5 font-medium">Plan</th>
                    <th className="px-3 py-2.5 font-medium">Amount</th>
                    <th className="px-3 py-2.5 font-medium">Status</th>
                    <th className="px-6 py-2.5 font-medium">Payment ID</th>
                  </tr>
                </thead>
                <tbody>
                  {payments.map((item) => (
                    <tr key={item.id} className="border-t border-[var(--ky-border)] text-[var(--ky-text)]">
                      <td className="whitespace-nowrap px-6 py-3">{formatDate(item.paidAt || item.createdAt) ?? "—"}</td>
                      <td className="px-3 py-3 capitalize">
                        {item.planName || item.planCode || "—"}
                        {item.interval ? ` · ${item.interval}` : ""}
                      </td>
                      <td className="px-3 py-3 tabular-nums">{money(item.currency, item.amount)}</td>
                      <td className="px-3 py-3 capitalize">{item.status}</td>
                      <td className="px-6 py-3 font-mono text-xs text-[var(--ky-text-secondary)]">
                        {item.razorpayPaymentId || item.razorpayOrderId || "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <ul className="divide-y divide-[var(--ky-border)] md:hidden">
                {payments.map((item) => (
                  <li key={item.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
                    <div className="min-w-0">
                      <p className="truncate font-medium capitalize text-[var(--ky-text)]">
                        {item.planName || item.planCode || "Payment"}
                      </p>
                      <p className="text-xs text-[var(--ky-text-secondary)]">
                        {formatDate(item.paidAt || item.createdAt) ?? "—"} · <span className="capitalize">{item.status}</span>
                      </p>
                    </div>
                    <span className="shrink-0 font-semibold tabular-nums text-[var(--ky-text)]">
                      {money(item.currency, item.amount)}
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      )}
    </div>
  );
};

export default MySubscriptionPage;
