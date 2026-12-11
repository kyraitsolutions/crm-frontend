import { API_ENDPOINT_PATH } from "@/constants/api's-path";
import { ApiService } from "@/services";

export type TConfigModule = { module: string; configType: string };
export type TStatusInput = { label: string; color: string };

export class ConfigurationService extends ApiService {
  async getConfigurations(params: TConfigModule) {
    return await this.get(`${API_ENDPOINT_PATH.CONFIGURATION.GET_CONFIGURATION}`, params);
  }

  async createConfigurationsItem(configId: string, payload: TStatusInput) {
    return await this.post(`${API_ENDPOINT_PATH.CONFIGURATION.createConfigItemPath(configId)}`, payload);
  }

  async updateConfigItem(configId: string, itemId: string, payload: TStatusInput) {
    return await this.put(`${API_ENDPOINT_PATH.CONFIGURATION.updateConfigItemPath(configId, itemId)}`, payload);
  }

  async deleteConfigurationItem(configId: string, itemId: string) {
    return await this.delete(`${API_ENDPOINT_PATH.CONFIGURATION.deleteConfigItemPath(configId, itemId)}`);
  }

  /** The whole list in its new order (drag to reorder). */
  async reorderConfigItems(configId: string, items: { id: string; order: number }[]) {
    return await this.patch(`${API_ENDPOINT_PATH.CONFIGURATION.reorderConfigItemsPath(configId)}`, { items });
  }
}

export const configurationService = new ConfigurationService();
