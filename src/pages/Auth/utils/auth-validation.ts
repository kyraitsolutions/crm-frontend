// Field rules shared by the auth forms. Messages are user-facing copy.

export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const OTP_LENGTH = 6;

export const isEmail = (value: string) => EMAIL_PATTERN.test(value);

/** Returns an error message, or undefined when valid. `value` should already be trimmed. */
export const validateEmail = (value: string, emptyMessage = "Enter your email address.") => {
  if (!value) return emptyMessage;
  if (!isEmail(value)) return "Enter a valid email, like name@company.com.";
  return undefined;
};
