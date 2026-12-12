import { create } from "zustand";

import type { ApiResponse } from "@/types";
import { CONFIGURATION_MAP, type TConfigTab, type TStatusTab } from "../constants/configuration.constants";
import { configurationService, type TStatusInput } from "../services/configuration.service";

export interface ConfigurationItem {
  _id: string;
  key: string;
  label: string;
  color?: string;
  system?: boolean;
  editable?: boolean;
  deletable?: boolean;
  order?: number;
}

type TLists = Partial<Record<TStatusTab, { configId: string | null; items: ConfigurationItem[] }>>;

interface ConfigurationState {
  activeTab: TConfigTab;
  /** Per tab, so switching back shows the list at once (refreshed quietly). */
  lists: TLists;
  loading: boolean;
  error: boolean;
  setActiveTab: (tab: TConfigTab) => void;
  getConfigurations: () => Promise<void>;
  getConfigurationByType: (configType: string) => Promise<ConfigurationItem[]>;
  createConfigurationItem: (payload: TStatusInput) => Promise<ApiResponse<unknown>>;
  updateConfigurationItem: (itemId: string, payload: TStatusInput) => Promise<ApiResponse<unknown>>;
  deleteConfigurationItem: (itemId: string) => Promise<ApiResponse<unknown>>;
  reorderConfigurationItems: (ids: string[]) => Promise<void>;
}

const isStatusTab = (tab: TConfigTab): tab is TStatusTab => tab in CONFIGURATION_MAP;
const sorted = (items: ConfigurationItem[]) => [...items].sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0));

export const useConfigurationStore = create<ConfigurationState>((set, get) => {
  const current = () => {
    const tab = get().activeTab;
    if (!isStatusTab(tab)) throw new Error("Not a status list");
    const list = get().lists[tab];
    if (!list?.configId) throw { message: "This list isn't set up yet. Refresh the page and try again." };
    return { tab, configId: list.configId, items: list.items };
  };
  const setItems = (tab: TStatusTab, items: ConfigurationItem[]) =>
    set((state) => ({ lists: { ...state.lists, [tab]: { configId: state.lists[tab]?.configId ?? null, items } } }));

  return {
    activeTab: "lead-status",
    lists: {},
    loading: false,
    error: false,

    setActiveTab: (tab) => set({ activeTab: tab, error: false }),

    getConfigurations: async () => {
      const tab = get().activeTab;
      if (!isStatusTab(tab)) return;
      const { module, configType } = CONFIGURATION_MAP[tab];
      // A spinner only the first time; after that the list stays while it refreshes.
      if (!get().lists[tab]) set({ loading: true, error: false });
      try {
        const response = await configurationService.getConfigurations({ module, configType });
        const doc = (response.data as { doc?: { id?: string; _id?: string; values?: ConfigurationItem[] } } | undefined)?.doc;
        set((state) => ({ lists: { ...state.lists, [tab]: { configId: doc?.id ?? doc?._id ?? null, items: sorted(doc?.values ?? []) } } }));
        if (get().activeTab === tab) set({ error: false });
      } catch {
        if (get().activeTab === tab && !get().lists[tab]) set({ error: true });
      } finally {
        if (get().activeTab === tab) set({ loading: false });
      }
    },

    getConfigurationByType: async (configType) => {
      const config = CONFIGURATION_MAP[configType as TStatusTab];
      if (!config) return [];
      const response = await configurationService.getConfigurations({ module: config.module, configType: config.configType });
      return sorted((response.data as { doc?: { values?: ConfigurationItem[] } } | undefined)?.doc?.values ?? []);
    },

    createConfigurationItem: async (payload) => {
      const { configId } = current();
      const response = await configurationService.createConfigurationsItem(configId, payload);
      await get().getConfigurations();
      return response;
    },

    updateConfigurationItem: async (itemId, payload) => {
      const { tab, configId, items } = current();
      const response = await configurationService.updateConfigItem(configId, itemId, payload);
      setItems(tab, items.map((item) => (item._id === itemId ? { ...item, ...payload } : item)));
      void get().getConfigurations();
      return response;
    },

    deleteConfigurationItem: async (itemId) => {
      const { tab, configId, items } = current();
      setItems(tab, items.filter((item) => item._id !== itemId));
      try {
        return await configurationService.deleteConfigurationItem(configId, itemId);
      } catch (error) {
        setItems(tab, items);
        throw error;
      }
    },

    reorderConfigurationItems: async (ids) => {
      const { tab, configId, items } = current();
      const byId = new Map(items.map((item) => [item._id, item]));
      const next = ids.map((id, index) => ({ ...byId.get(id)!, order: index + 1 })).filter((item) => item._id);
      setItems(tab, next);
      try {
        await configurationService.reorderConfigItems(configId, next.map((item) => ({ id: item._id, order: item.order! })));
      } catch (error) {
        setItems(tab, items);
        throw error;
      }
    },
  };
});
