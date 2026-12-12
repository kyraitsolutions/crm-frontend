import { beforeEach, describe, expect, it } from "vitest";

import { COOKIES_STORAGE } from "@/constants";
import { useAuthStore } from "@/stores/auth.store";
import { useAccountAccessStore } from "@/stores/account-access.store";
import { useAccountsStore } from "@/stores/accounts.store";
import { CookieUtils } from "@/utils/cookie-storage.utils";

import { clearSession, saveAuthToken } from "../auth-session";

const signedIn = () => {
  useAuthStore.setState({ user: { id: "old", email: "old@example.com", onboarding: true } as never, accountId: "acc-old", accountName: "Old Co" });
  useAccountAccessStore.setState({ accountId: "acc-old", role: "owner", permissions: ["leads.view"] });
  useAccountsStore.setState({ accounts: [{ id: "acc-old", accountName: "Old Co" }] as never });
};

describe("auth session", () => {
  beforeEach(signedIn);

  it("log out forgets the previous user, workspace and permissions", () => {
    clearSession();
    expect(useAuthStore.getState()).toMatchObject({ user: null, accountId: null, accountName: null });
    expect(useAccountAccessStore.getState().permissions).toEqual([]);
    expect(useAccountsStore.getState().accounts).toEqual([]);
  });

  // A new sign-up in the same tab must not reuse the last user (who had finished
  // onboarding), or the guard sends the new account to the dashboard.
  it("a new sign-in drops the old user before saving the token", () => {
    saveAuthToken("new-token");
    expect(useAuthStore.getState().user).toBeNull();
    expect(useAccountAccessStore.getState().permissions).toEqual([]);
    expect(CookieUtils.getItem(COOKIES_STORAGE.auth_token)).toBe("new-token");
  });
});
