import type { ApiResponse } from "@/types";
import type {
  OrganizationSubscriptionSnapshot,
  SubscriptionPlanView,
} from "@/types/subscription.type";
import { ApiService } from "./api.service";

export class SubscriptionService extends ApiService {
  async getCurrent(): Promise<ApiResponse<OrganizationSubscriptionSnapshot>> {
    return this.get("/subscription");
  }

  async getPlans(): Promise<ApiResponse<SubscriptionPlanView>> {
    return this.get("/subscription/plans");
  }

  async getAllSubscription(): Promise<ApiResponse<SubscriptionPlanView>> {
    return this.getPlans();
  }

  /** Price summary before paying (GST and an offer code applied). */
  async quote(planId: string, interval: "monthly" | "yearly", couponCode?: string | null) {
    return this.post("/subscription/quote", { planId, interval, ...(couponCode ? { couponCode } : {}) });
  }

  async checkout(planId: string, interval: "monthly" | "yearly", couponCode?: string | null) {
    return this.post("/subscription/checkout", { planId, interval, ...(couponCode ? { couponCode } : {}) });
  }

  async getInvoices() {
    return this.get("/subscription/invoices");
  }

  /** The printable invoice page (needs the sign-in header, so it comes back as a file). */
  async getInvoiceHtml(invoiceId: string): Promise<Blob> {
    const response = (await this.get(`/subscription/invoices/${invoiceId}/html`, undefined, { responseType: "blob" })) as unknown as { data: Blob };
    return response.data;
  }

  async verifyPayment(payload: {
    razorpay_order_id: string;
    razorpay_payment_id: string;
    razorpay_signature: string;
  }) {
    return this.post("/subscription/payment/verify", payload);
  }

  async cancel() {
    return this.post("/subscription/cancel");
  }

  async acknowledgeExpiration() {
    return this.post("/subscription/expiration-prompt/acknowledge");
  }

  async getPayments() {
    return this.get("/subscription/payments");
  }
}
