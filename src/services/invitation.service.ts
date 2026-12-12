import type { ApiResponse } from "@/types";
import { ApiService } from "./api.service";

export type TInvitation = {
  email: string;
  inviterName: string | null;
  workspaceName: string;
  roleName: string | null;
  status: "PENDING" | "ACCEPTED" | "DECLINED";
};
export type TInviteAccepted = { email: string; needsPassword: boolean; setPasswordToken?: string };

/** Team invitations (public: the token from the email is the proof; sent in the body, never the URL). */
export class InvitationService extends ApiService {
  async check(token: string): Promise<ApiResponse<TInvitation>> {
    return await this.post("/invitations/check", { token });
  }
  async accept(token: string): Promise<ApiResponse<TInviteAccepted>> {
    return await this.post("/invitations/accept", { token });
  }
  async decline(token: string): Promise<ApiResponse<{ declined: true }>> {
    return await this.post("/invitations/decline", { token });
  }
}
