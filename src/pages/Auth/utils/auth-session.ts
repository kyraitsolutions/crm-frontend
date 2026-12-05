import { COOKIES_STORAGE } from "@/constants";
import { CookieUtils } from "@/utils/cookie-storage.utils";

// Where a successful sign-in / sign-up leaves the user. Keep this the only place that
// writes the auth cookie from the auth screens.

/** Cookie lifetime: "Remember me" keeps the session longer; unchecked keeps today's 7 days. */
export const REMEMBER_DAYS = 30;
export const DEFAULT_DAYS = 7;

export const saveAuthToken = (token: string, remember = false) =>
  CookieUtils.setItem(COOKIES_STORAGE.auth_token, token, remember ? REMEMBER_DAYS : DEFAULT_DAYS);

/** Full-page redirect to the backend Google flow; it returns to /auth/callback. */
export const startGoogleSignIn = () => {
  CookieUtils.clear();
  window.location.href = `${import.meta.env.VITE_API_URL}/api/auth/google`;
};
