import { BILLING_ROLES } from "@/constants/subscription.constant";
import { PlanUpgradeOverlay } from "@/components/subscription/PlanUpgradeOverlay";
import { SubscriptionService } from "@/services/subscription.service";
import { useAuthStore } from "@/stores";
import { useSubscription } from "@/hooks/useSubscription";
import type { SubscriptionPlanView } from "@/types/subscription.type";
import { Check, Lock } from "lucide-react";
import { PaymentNotice } from "@/components/subscription/PaymentNotice";
import { cn } from "@/lib/utils";
import { useEffect, useState } from "react";
import { ToastMessageService } from "@/services";
import { useNavigate } from "react-router-dom";
import DataLoader from "@/components/Loader/data-loader";
import { KyraButton } from "@/components/kyra";
import { CheckoutSummaryDialog } from "@/components/subscription/CheckoutSummaryDialog";

declare global {
  interface Window {
    Razorpay: any;
  }
}

type ProcessingState = "checkout" | "activating" | null;

export const SubscriptionPage = () => {
  const subscriptionService = new SubscriptionService();
  const toastService = new ToastMessageService();
  const navigate = useNavigate();
  const { user } = useAuthStore((state) => state);
  const { subscription, refresh } = useSubscription();
  const [plans, setPlans] = useState<SubscriptionPlanView[]>([]);
  const [plansLoading, setPlansLoading] = useState(true);
  const [billingPeriod, setBillingPeriod] = useState<"monthly" | "yearly">(
    "monthly",
  );
  const [processing, setProcessing] = useState<ProcessingState>(null);
  const [failure, setFailure] = useState<string | null>(null);
  // The plan picked: the order summary (offer code, GST, total) opens before Razorpay.
  const [picked, setPicked] = useState<SubscriptionPlanView | null>(null);
  const canBill = BILLING_ROLES.includes(String(user?.role?.name || "").toUpperCase());

  const loadPlans = async () => {
    setPlansLoading(true);
    try {
      const response = await subscriptionService.getPlans();
      setPlans(response.data?.docs || []);
    } catch (error: any) {
      toastService.error(error?.message || "Failed to load plans");
    } finally {
      setPlansLoading(false);
    }
  };

  useEffect(() => {
    if (!processing) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "Your plan is still being updated. Please wait.";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [processing]);

  const handleChoosePlan = (plan: SubscriptionPlanView) => {
    if (!canBill) {
      toastService.error("Only organization owners and admins can change billing.");
      return;
    }
    if (processing) return;
    setFailure(null);
    setPicked(plan);
  };

  const pay = async (planId: string, couponCode: string | null) => {
    if (processing) return;
    try {
      setProcessing("checkout");
      const checkout = await subscriptionService.checkout(planId, billingPeriod, couponCode);
      const result = checkout.data?.doc;
      if (!window.Razorpay) {
        toastService.error("Razorpay SDK is not loaded");
        setProcessing(null);
        return;
      }

      const options = {
        key: result?.keyId,
        amount: result?.order?.amount,
        currency: result?.order?.currency || "INR",
        name: "Kyra AI CRM",
        description: result?.plan?.name,
        order_id: result?.order?.id,
        modal: {
          ondismiss: () => {
            setProcessing(null);
          },
        },
        handler: async (response: any) => {
          setProcessing("activating");
          try {
            await subscriptionService.verifyPayment(response);
            await refresh();
            toastService.success("Your plan has been upgraded");
            navigate("/dashboard/settings/my-plan", { state: { payment: "success" } });
          } catch (error: any) {
            const message =
              error?.message || "Payment could not be verified. Your plan was not changed.";
            setFailure(message);
            toastService.error(message);
          } finally {
            setProcessing(null);
          }
        },
        prefill: {
          email: user?.email,
        },
        theme: { color: "#D6336C" },
      };

      const rzp = new window.Razorpay(options);
      rzp.on("payment.failed", (failure: any) => {
        setProcessing(null);
        const message = failure?.error?.description || "Payment failed. Please try again.";
        setFailure(message);
        toastService.error(message);
      });
      setProcessing(null);
      setPicked(null);
      rzp.open();
    } catch (error: any) {
      setProcessing(null);
      toastService.error(error?.message || "Unable to start checkout");
    }
  };

  useEffect(() => {
    void loadPlans();
  }, []);

  const overlay =
    processing === "checkout" && !picked
      ? {
          title: "Preparing checkout",
          description: "Creating your secure payment order. Please wait.",
        }
      : processing === "activating"
        ? {
            title: "Upgrading your plan",
            description:
              "Payment received. We are activating your subscription now. This can take a few seconds.",
          }
        : null;

  const priceFor = (plan: SubscriptionPlanView) =>
    billingPeriod === "yearly" ? plan.yearlyPrice ?? plan.price?.annually : plan.monthlyPrice ?? plan.price?.monthly;

  const highlights = (plan: SubscriptionPlanView) => {
    // Newer API: limits in words and the catalog features this plan includes (admin › Features).
    if (plan.limitList || plan.featureList) {
      return [
        ...(plan.limitList || []).map((l) => l.text),
        ...(plan.featureList || []).filter((f) => f.included).map((f) => (f.comingSoon ? `${f.label} (coming soon)` : f.label)),
      ];
    }
    const limits = plan.limits;
    if (!limits) return [];
    const count = (value: number | undefined, unit: string) =>
      typeof value !== "number" ? null : value < 0 ? `Unlimited ${unit}` : `${value.toLocaleString("en-IN")} ${unit}`;
    return [
      count(limits.emailsPerMonth, "emails / month"),
      count(limits.whatsappMessagesPerMonth, "WhatsApp messages / month"),
      count(limits.teamMembers, limits.teamMembers === 1 ? "seat" : "seats"),
      count(limits.leadsPerMonth, "leads / month"),
      count(limits.chatbots, limits.chatbots === 1 ? "chatbot" : "chatbots"),
      plan.featureMap?.WHATSAPP_AI_AGENT
        ? count(limits.aiConversationsPerMonth, "AI conversations / month")
        : null,
    ].filter((line): line is string => Boolean(line));
  };

  const bestSaving = Math.max(0, ...plans.map((p) => p.yearlySavingPercent || 0));
  // Columns that suit the number of plans (the admin can publish any number): 4 in a row for 4 or 8.
  const grid =
    plans.length <= 2
      ? "sm:grid-cols-2"
      : plans.length === 4 || plans.length === 7 || plans.length === 8
        ? "sm:grid-cols-2 xl:grid-cols-4"
        : "sm:grid-cols-2 lg:grid-cols-3";

  return (
    <div className="w-full space-y-6 pb-10">
      <CheckoutSummaryDialog
        open={Boolean(picked)}
        planId={picked?.id ?? null}
        planName={picked?.name ?? ""}
        interval={billingPeriod}
        paying={processing === "checkout"}
        onClose={() => setPicked(null)}
        onPay={(couponCode) => picked && pay(picked.id, couponCode)}
      />
      {overlay && (
        <PlanUpgradeOverlay title={overlay.title} description={overlay.description} />
      )}
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ky-primary-text)]">Billing</p>
        <h1 className="mt-1 text-xl font-semibold text-[var(--ky-text)]">Subscription plans</h1>
        <p className="mt-1 text-sm text-[var(--ky-text-secondary)]">
          Choose the plan that fits your workspace. WhatsApp AI Agent is a premium add-on.
        </p>
      </div>

      {failure && <PaymentNotice outcome="failed" message={failure} />}

      <div
        role="radiogroup"
        aria-label="Billing period"
        className="inline-flex rounded-xl border border-[var(--ky-border)] bg-[var(--ky-bg-surface)] p-1"
      >
        {(["monthly", "yearly"] as const).map((period) => (
          <button
            key={period}
            type="button"
            role="radio"
            aria-checked={billingPeriod === period}
            onClick={() => setBillingPeriod(period)}
            className={cn(
              "h-8 rounded-lg px-4 text-sm font-medium capitalize transition-colors",
              billingPeriod === period
                ? "bg-[var(--ky-primary-subtle)] text-[var(--ky-primary-text)]"
                : "text-[var(--ky-text-secondary)] hover:text-[var(--ky-text)]",
            )}
          >
            {period}
            {period === "yearly" && bestSaving > 0 && (
              <span className="ml-1.5 rounded-md bg-[var(--ky-success-bg)] px-1.5 py-0.5 text-[11px] font-semibold normal-case text-[var(--ky-success)]">
                Save up to {bestSaving}%
              </span>
            )}
          </button>
        ))}
      </div>

      {!canBill && (
        <p className="flex items-center gap-2 text-sm text-[var(--ky-text-secondary)]">
          <Lock className="size-4" aria-hidden />
          Only the workspace owner or an admin can change the plan.
        </p>
      )}

      {plansLoading ? (
        <DataLoader className="h-64" />
      ) : plans.length === 0 ? (
        <p className="rounded-2xl border border-[var(--ky-border)] bg-[var(--ky-bg-surface)] p-6 text-sm text-[var(--ky-text-secondary)]">
          No plans are available right now.
        </p>
      ) : (
        <ul className={cn("grid gap-4", grid)}>
          {plans.map((plan) => {
            const price = priceFor(plan);
            const isCurrent = subscription?.plan?.id === plan.id;
            return (
              <li
                key={plan.id}
                aria-current={isCurrent ? "true" : undefined}
                className={cn(
                  "flex flex-col rounded-2xl border p-5",
                  isCurrent
                    ? "border-[var(--ky-primary-subtle-border)] bg-[var(--ky-primary-subtle)]"
                    : "border-[var(--ky-border)] bg-[var(--ky-bg-surface)]",
                )}
              >
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-semibold capitalize text-[var(--ky-text)]">{plan.name}</h2>
                  {plan.featured && !isCurrent && (
                    <span className="rounded-md bg-[var(--ky-primary-subtle)] px-2 py-0.5 text-xs font-medium text-[var(--ky-primary-text)]">
                      Popular
                    </span>
                  )}
                </div>
                <p className="mt-2 text-xl font-semibold tabular-nums text-[var(--ky-text)]">
                  ₹{Number(price || 0).toLocaleString("en-IN")}
                  <span className="text-sm font-normal text-[var(--ky-text-secondary)]">
                    {" "}/ {billingPeriod === "yearly" ? "year" : "month"}
                  </span>
                </p>
                {plan.description && (
                  <p className="mt-1 text-sm text-[var(--ky-text-secondary)]">{plan.description}</p>
                )}
                <ul className="mt-4 space-y-2 text-sm text-[var(--ky-text-secondary)]">
                  {[...highlights(plan), ...(plan.features || [])].map((line) => (
                    <li key={line} className="flex items-start gap-2">
                      <Check className="mt-0.5 size-4 shrink-0 text-[var(--ky-primary-text)]" aria-hidden />
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>
                <div className="mt-auto pt-5">
                  {isCurrent ? (
                    <span className="inline-flex h-10 items-center gap-2 rounded-lg border border-[var(--ky-border)] bg-[var(--ky-bg-surface)] px-4 text-sm font-medium text-[var(--ky-text)]">
                      <Check className="size-4 text-[var(--ky-primary-text)]" aria-hidden />
                      Current plan
                    </span>
                  ) : (
                    <KyraButton disabled={!canBill || Boolean(processing)} onClick={() => handleChoosePlan(plan)}>
                      {plan.button || "Choose plan"}
                    </KyraButton>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};
