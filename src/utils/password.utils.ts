// Password rules shared by every "set a password" screen (sign-up, reset, settings).
// Keep in sync with the backend: crm-backend/src/services/user.service.ts (PASSWORD_RULES).

export type TPasswordRule = { id: string; label: string; test: (password: string) => boolean };

export const PASSWORD_RULES: readonly TPasswordRule[] = [
  { id: "length", label: "At least 8 characters", test: (p) => p.length >= 8 },
  { id: "case", label: "Uppercase and lowercase letters", test: (p) => /[a-z]/.test(p) && /[A-Z]/.test(p) },
  { id: "symbol", label: "A number and a special character", test: (p) => /\d/.test(p) && /[^A-Za-z0-9]/.test(p) },
];

/** True when every rule passes. */
export const meetsPasswordRules = (password: string) => PASSWORD_RULES.every((rule) => rule.test(password));

/** 0–4: one point per rule met, plus one for 12+ characters once all rules pass. */
export const passwordScore = (password: string) => {
  if (!password) return 0;
  const met = PASSWORD_RULES.filter((rule) => rule.test(password)).length;
  return met === PASSWORD_RULES.length && password.length >= 12 ? 4 : met;
};
