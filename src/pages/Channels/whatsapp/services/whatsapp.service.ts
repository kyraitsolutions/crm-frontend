import { API_ENDPOINT_PATH } from "@/constants/api's-path";
import { ApiService } from "@/services";

export class WhatsAppService extends ApiService {
  async registerPhoneNumber(payload: { accountId: string; pin: string }) {
    const response = await this.post(
      API_ENDPOINT_PATH.WHATSAPP.REGISTER_PHONE_NUMBER(payload.accountId),
      payload,
    );

    return response;
  }

  async sendMessage(accountId: string, payload: any) {
    const response = await this.post(
      API_ENDPOINT_PATH.WHATSAPP.MESSAGES.getSendMessagePath(accountId),
      payload,
      // Media goes through our server and then up to Meta: the default 30s is too short for a
      // 16 MB video on a slow line, and a timeout here would mark a message failed that was sent.
      { headers: { "Content-Type": "multipart/form-data" }, timeout: 120_000 },
    );
    return response;
  }

  async syncContacts(accountId: string) {
    const response = await this.post(
      API_ENDPOINT_PATH.WHATSAPP.syncContacts(accountId),
    );

    return response;
  }
}

export const whatsappService = new WhatsAppService();
