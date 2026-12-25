import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { SubscriptionService } from "@/services/subscription.service";
import { CheckoutSummaryDialog } from "../CheckoutSummaryDialog";

// Plans › Choose plan: the order summary shows GST and an offer code before Razorpay opens.

const base = {
  planId: "p1",
  planName: "Professional",
  interval: "monthly" as const,
  currency: "INR",
  lines: [{ description: "Professional · Monthly", quantity: 1, amount: 999 }],
  subtotal: 999,
  discount: null,
  coupon: null,
  pricesIncludeTax: false,
  taxable: 999,
  taxes: [
    { label: "CGST 9%", ratePercent: 9, amount: 89.91 },
    { label: "SGST 9%", ratePercent: 9, amount: 89.91 },
  ],
  tax: 179.82,
  total: 1178.82,
  totalPaise: 117882,
};

describe("CheckoutSummaryDialog", () => {
  const quote = vi.spyOn(SubscriptionService.prototype, "quote");

  beforeEach(() => {
    quote.mockReset();
  });

  it("shows GST and the total, applies an offer and pays with it", async () => {
    quote.mockImplementation(async (_plan, _interval, code) =>
      ({
        data: {
          doc: code
            ? { ...base, discount: { label: "Diwali (DIWALI20)", amount: 199.8 }, coupon: { code: "DIWALI20", name: "Diwali" }, total: 943.06 }
            : base,
        },
      }) as never,
    );
    const onPay = vi.fn();
    render(<CheckoutSummaryDialog open planId="p1" planName="Professional" interval="monthly" paying={false} onClose={vi.fn()} onPay={onPay} />);

    expect(await screen.findByText("CGST 9%")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Pay ₹1,178\.82/ })).toBeEnabled();
    expect(screen.getByText(/GST is added to the plan price/)).toBeInTheDocument();

    await userEvent.type(screen.getByLabelText(/Offer code/), "diwali20");
    await userEvent.click(screen.getByRole("button", { name: "Apply" }));
    expect(await screen.findByText(/applied/)).toBeInTheDocument();
    expect(quote).toHaveBeenLastCalledWith("p1", "monthly", "DIWALI20");

    await userEvent.click(screen.getByRole("button", { name: /Pay ₹943\.06/ }));
    expect(onPay).toHaveBeenCalledWith("DIWALI20");
  });

  it("explains a code that can't be used", async () => {
    quote.mockImplementation(async (_plan, _interval, code) => {
      if (code) throw { message: "This offer has ended." };
      return { data: { doc: base } } as never;
    });
    render(<CheckoutSummaryDialog open planId="p1" planName="Professional" interval="monthly" paying={false} onClose={vi.fn()} onPay={vi.fn()} />);
    await screen.findByText("CGST 9%");
    await userEvent.type(screen.getByLabelText(/Offer code/), "OLD");
    await userEvent.click(screen.getByRole("button", { name: "Apply" }));
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("This offer has ended."));
  });
});
