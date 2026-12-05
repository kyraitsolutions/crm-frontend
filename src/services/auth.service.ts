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

  async forgotPassword(userData: any): Promise<ApiResponse<ILoginResponse>> {
    // console.log("called")
    return await this.post(
      `${API_ENDPOINT_PATH.AUTH_USER.FORGOT}`,
      userData
    );
  }
  async verifyOTP(userData: any): Promise<ApiResponse<any>> {
    return await this.post(
      `${API_ENDPOINT_PATH.AUTH_USER.VERIFYOTP}`,
      userData
    );
  }
  async resetPassword(userData: any): Promise<ApiResponse<any>> {
    return await this.post(
      `${API_ENDPOINT_PATH.AUTH_USER.RESET}`,
      userData
    );
  }
}
