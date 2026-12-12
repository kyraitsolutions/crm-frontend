import type { ApiResponse, ILoginResponse, IUser } from "@/types";
import { ApiService } from "./api.service";
import { API_ENDPOINT_PATH } from "@/constants/api's-path";

export class AuthService extends ApiService {
  async getProfile(): Promise<ApiResponse<IUser>> {
    return await this.getMe();
  }

  async getMe(): Promise<ApiResponse<IUser>> {
    return await this.get(
      `${API_ENDPOINT_PATH.AUTH_USER.ME}?includes=organization,permissions`,
    );
  }
  async register(userData: {
    firstName: string;
    lastName: string;
    email: string;
    phone?: string;
    password: string;
  }): Promise<ApiResponse<ILoginResponse>> {
    return await this.post(
      `${API_ENDPOINT_PATH.AUTH_USER.REGISTER}`,
      userData
    );
  }
  async login(credentials: { email: string; password: string }): Promise<ApiResponse<ILoginResponse>> {
    return await this.post(
      `${API_ENDPOINT_PATH.AUTH_USER.LOGIN}`,
      credentials
    );
  }

  /** Sign in with OTP: emails a 6-digit code if the account exists (reply is the same either way). */
  async requestLoginOtp(email: string): Promise<ApiResponse<Record<string, never>>> {
    return await this.post(`${API_ENDPOINT_PATH.AUTH_USER.LOGIN_OTP_REQUEST}`, { email });
  }

  /** Sign in with OTP: same response as login() → data.doc.token */
  async verifyLoginOtp(payload: { email: string; otp: string }): Promise<ApiResponse<ILoginResponse>> {
    return await this.post(`${API_ENDPOINT_PATH.AUTH_USER.LOGIN_OTP_VERIFY}`, payload);
  }

  // ─── Password recovery (contract: crm-backend README "Password recovery") ─────
  /** Emails a reset link + code if the account exists (reply is the same either way). */
  async forgotPassword(email: string): Promise<ApiResponse<Record<string, never>>> {
    return await this.post(`${API_ENDPOINT_PATH.AUTH_USER.FORGOT}`, { email });
  }

  /** Code from the reset email → data.doc is the reset token. */
  async verifyOTP(payload: { email: string; otp: string }): Promise<ApiResponse<string>> {
    return await this.post(`${API_ENDPOINT_PATH.AUTH_USER.VERIFYOTP}`, payload);
  }

  /** Is the link token still usable? 401 + RESET_LINK_INVALID | _EXPIRED | _USED when not. */
  async checkResetToken(resetToken: string): Promise<ApiResponse<{ email: string }>> {
    return await this.post(`${API_ENDPOINT_PATH.AUTH_USER.RESET_CHECK}`, { resetToken });
  }

  async resetPassword(payload: { resetToken: string; newPassword: string }): Promise<ApiResponse<{ email: string }>> {
    return await this.post(`${API_ENDPOINT_PATH.AUTH_USER.RESET}`, payload);
  }
}
