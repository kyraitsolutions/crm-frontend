import { useAnimationControls } from "framer-motion";
import { useState } from "react";
import { useNavigate } from "react-router-dom";

import { AuthService } from "@/services";
import type { ApiError } from "@/types";
import { formatPhone, validatePhone } from "@/utils/phone.utils";
import { meetsPasswordRules, passwordScore } from "@/utils/password.utils";
import type { TAccountDraft } from "../components/register/account-card-preview";
import { toRegisterAlert, type TRegisterAlert } from "../utils/auth-errors";
import { saveAuthToken, startGoogleSignIn } from "../utils/auth-session";
import { isEmail, validateEmail } from "../utils/auth-validation";

// All sign-up state and rules. The page renders; this hook decides.
// Contract: POST /api/auth/register { firstName, lastName, email, phone?, password }
// → 201, token at response.data.doc.token. Errors: see utils/auth-errors.ts.

const authService = new AuthService();

export type TRegisterValues = {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  password: string;
  confirmPassword: string;
};
export type TRegisterField = keyof TRegisterValues | "terms";
export type TRegisterErrors = Partial<Record<TRegisterField, string>>;

const EMPTY: TRegisterValues = { firstName: "", lastName: "", email: "", phone: "", password: "", confirmPassword: "" };

// `phone` is E.164 from KyraPhoneField ("+919876543210") or "".
const validate = (values: TRegisterValues, agreed: boolean): TRegisterErrors => {
  return {
    firstName: values.firstName.trim() ? undefined : "Enter your first name.",
    email: validateEmail(values.email.trim(), "Enter your work email."),
    phone: validatePhone(values.phone), // optional; checked for its country when given
    password: meetsPasswordRules(values.password) ? undefined : "Your password doesn't meet all the rules below.",
    confirmPassword: !values.confirmPassword
      ? "Confirm your password."
      : values.confirmPassword === values.password
        ? undefined
        : "Passwords don't match.",
    terms: agreed ? undefined : "Agree to the Terms and Privacy Policy to continue.",
  };
};

/** DOM id of each field, so a failed submit can focus the first problem. */
export const registerFieldId = (field: TRegisterField) => (field === "terms" ? "terms" : `register-${field}`);

export const useRegisterForm = () => {
  const navigate = useNavigate();
  const shakeControls = useAnimationControls();

  const [values, setValues] = useState<TRegisterValues>(EMPTY);
  const [agreed, setAgreedState] = useState(false);
  const [errors, setErrors] = useState<TRegisterErrors>({});
  const [alert, setAlert] = useState<TRegisterAlert | null>(null);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  const setValue = (field: keyof TRegisterValues, value: string) => {
    setValues((v) => ({ ...v, [field]: value }));
    setErrors((e) => ({ ...e, [field]: undefined }));
    setAlert(null);
  };

  const setAgreed = (value: boolean) => {
    setAgreedState(value);
    setErrors((e) => ({ ...e, terms: undefined }));
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;

    const nextErrors = validate(values, agreed);
    setErrors(nextErrors);
    const firstInvalid = (Object.keys(nextErrors) as TRegisterField[]).find((key) => nextErrors[key]);
    if (firstInvalid) {
      shakeControls.start("shake");
      document.getElementById(registerFieldId(firstInvalid))?.focus();
      return;
    }

    try {
      setLoading(true);
      setAlert(null);
      const phone = values.phone;
      const response = await authService.register({
        firstName: values.firstName.trim(),
        lastName: values.lastName.trim(),
        email: values.email.trim().toLowerCase(),
        ...(phone ? { phone } : {}),
        password: values.password,
      });
      const token = response.data?.doc?.token;
      if (response.status === 201 && token) {
        saveAuthToken(token);
        navigate("/", { replace: true });
        return;
      }
      setAlert(toRegisterAlert({ message: response.message }));
    } catch (err) {
      setAlert(toRegisterAlert(err as ApiError));
      shakeControls.start("shake");
    } finally {
      setLoading(false);
    }
  };

  const continueWithGoogle = () => {
    setGoogleLoading(true);
    startGoogleSignIn();
  };

  /** What the ID card on the left panel shows. */
  const draft: TAccountDraft = {
    firstName: values.firstName,
    lastName: values.lastName,
    email: values.email,
    phone: values.phone ? formatPhone(values.phone) : "",
    strength: passwordScore(values.password),
    emailValid: isEmail(values.email.trim()),
    passwordOk: meetsPasswordRules(values.password) && values.password === values.confirmPassword,
    agreed,
  };

  return {
    values,
    setValue,
    agreed,
    setAgreed,
    errors,
    alert,
    loading,
    googleLoading,
    submit,
    continueWithGoogle,
    shakeControls,
    draft,
  };
};

export type TRegisterController = ReturnType<typeof useRegisterForm>;
