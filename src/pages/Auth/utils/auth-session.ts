import { COOKIES_STORAGE } from "@/constants";
import { useAuthStore } from "@/stores/auth.store";
import { useAccountAccessStore } from "@/stores/account-access.store";
import { useAccountsStore } from "@/stores/accounts.store";
import { CookieUtils } from "@/utils/cookie-storage.utils";

// Where a successful sign-in / sign-up leaves the user. Keep this the only place that
// writes the auth cookie from the auth screens.

/** Cookie lifetime: "Remember me" keeps the session longer; unchecked keeps today's 7 days. */
export const REMEMBER_DAYS = 30;
export const DEFAULT_DAYS = 7;

/**
 * Forget who was signed in on this tab: the user, their workspace and its permissions.
 * The route guard only loads the user when the store is empty, so a user left here
 * after logging out was reused for the next sign-in or sign-up (a new account then
 * skipped onboarding and saw the previous person's workspace).
 */
export const resetSessionState = () => {
  useAuthStore.setState({ user: null, accountId: null, accountName: null, lastSlug: null });
  useAccountAccessStore.setState({ accountId: null, role: null, permissions: [] });
  useAccountsStore.setState({ accounts: [] });
};

/** Log out: cookies and in-memory session both go. */
export const clearSession = () => {
  CookieUtils.clear();
  resetSessionState();
};

/** A new sign-in or sign-up: drop whatever the last person left in memory, then save the token. */
export const saveAuthToken = (token: string, remember = false) => {
  resetSessionState();
  CookieUtils.setItem(COOKIES_STORAGE.auth_token, token, remember ? REMEMBER_DAYS : DEFAULT_DAYS);
};

/** Full-page redirect to the backend Google flow; it returns to /auth/callback. */
export const startGoogleSignIn = () => {
  CookieUtils.clear();
  window.location.href = `${import.meta.env.VITE_API_URL}/api/auth/google`;
};
