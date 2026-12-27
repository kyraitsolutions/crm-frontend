import { create } from "zustand";

import type { ApiError } from "@/types";

import { metaAdsApi, type TAdsStatus } from "../ads/meta-ads.api";

// Which ad account the Ads screens use, and whether Facebook allows ads at all. Shared by the
// account picker in each Ads header, Page & connection and the Ads pages, so a switch shows
// everywhere at once.

type MetaAdsStore = {
  accountId: string | null;
  status: TAdsStatus | null;
  loading: boolean;
  error: string | null;
  /** Bumps on every ad account switch / refresh; pages reload their data when it changes. */
  version: number;
  load: (accountId: string, force?: boolean) => Promise<TAdsStatus | null>;
  sync: (accountId: string) => Promise<void>;
  setActive: (accountId: string, adAccountId: string) => Promise<void>;
  reset: () => void;
};

export const useMetaAdsStore = create<MetaAdsStore>((set, get) => ({
  accountId: null,
  status: null,
  loading: false,
  error: null,
  version: 0,

  load: async (accountId, force = false) => {
    const current = get();
    if (!force && current.accountId === accountId && current.status) return current.status;
    set({ loading: true, error: null, ...(current.accountId !== accountId ? { status: null, accountId } : {}) });
    try {
      const status = await metaAdsApi.status(accountId);
      set({ status, loading: false, accountId });
      return status;
    } catch (error) {
      set({ loading: false, error: (error as ApiError)?.message || "Couldn't check the ads connection." });
      return null;
    }
  },

  sync: async (accountId) => {
    const status = await metaAdsApi.syncAdAccounts(accountId);
    set((state) => ({ status, accountId, version: state.version + 1 }));
  },

  setActive: async (accountId, adAccountId) => {
    const status = await metaAdsApi.setActiveAdAccount(accountId, adAccountId);
    set((state) => ({ status, accountId, version: state.version + 1 }));
  },

  reset: () => set({ accountId: null, status: null, loading: false, error: null }),
}));
