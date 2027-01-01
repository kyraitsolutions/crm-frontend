import { ApiService } from "@/services";

// /google/:accountId/* (backend modules/google). Tokens never reach the browser; the lead form
// webhook key comes only from its own edit-only endpoint.

export type TGoogleProductKey = "ads" | "analytics" | "searchConsole" | "businessProfile" | "tagManager";

export type TGoogleStatus = {
  /** The server has Google app keys. */
  configured: boolean;
  connected: boolean;
  account: { email: string; name: string; picture: string } | null;
  connectedAt: string | null;
  products: { key: TGoogleProductKey; label: string; granted: boolean }[];
};

export type TGoogleLeadForms = {
  enabled: boolean;
  webhookUrl: string;
  /** Only in answers to edit users (new key, show key). */
  key: string | null;
  createdAt: string | null;
  lastLeadAt: string | null;
  leadCount: number;
  lastTest: { at: string; leadId: string; fields: string[] } | null;
};

class GoogleApi extends ApiService {
  private base = (accountId: string) => `/google/${accountId}`;

  private async doc<T>(promise: Promise<{ data: unknown }>): Promise<T> {
    const res = await promise;
    const doc = (res.data as { doc?: T })?.doc;
    if (!doc) throw new Error("Kyra didn't answer as expected. Try again in a moment.");
    return doc;
  }

  status(accountId: string) {
    return this.doc<TGoogleStatus>(this.request("GET", this.base(accountId)));
  }

  /** Google's consent address; asks for the products already allowed plus these. */
  connect(accountId: string, products: TGoogleProductKey[] = []) {
    return this.doc<{ url: string }>(this.request("POST", `${this.base(accountId)}/connect`, { products }));
  }

  disconnect(accountId: string) {
    return this.doc<TGoogleStatus>(this.request("DELETE", this.base(accountId)));
  }

  leadForms(accountId: string) {
    return this.doc<TGoogleLeadForms>(this.request("GET", `${this.base(accountId)}/lead-forms`));
  }

  leadFormsKey(accountId: string) {
    return this.doc<{ key: string | null }>(this.request("GET", `${this.base(accountId)}/lead-forms/key`));
  }

  /** Turns leads on with a new key, or replaces the key (the old one stops at once). */
  rotateLeadFormsKey(accountId: string) {
    return this.doc<TGoogleLeadForms>(this.request("POST", `${this.base(accountId)}/lead-forms/key`, {}));
  }

  disableLeadForms(accountId: string) {
    return this.doc<TGoogleLeadForms>(this.request("DELETE", `${this.base(accountId)}/lead-forms`));
  }
}

export const googleApi = new GoogleApi();
