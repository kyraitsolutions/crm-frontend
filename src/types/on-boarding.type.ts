import { z } from "zod";

export const personalSchema = z.object({
  firstName: z.string().min(1, "First name is required"),
  lastName: z.string().min(1, "Last name is required"),
  email: z.string().email("Enter a valid email"),
});

export const companySchema = z.object({
  // ── Company basics ──────────────────────────────────────────
  name: z.string().min(1, "Company name is required"),
  email: z.email("Enter a valid email").optional(),
  industry: z.string().min(1, "Industry is required"),
  phone: z.string().min(1, "Phone number is required"),
  website: z.string().url("Enter a valid URL").optional().or(z.literal("")),
  companySize: z.string().min(1, "Company size is required"),
  currency: z.string().min(1, "Default currency is required").default("INR").optional(),
  taxId: z.string().optional(),

  // ── Registered address ───────────────────────────────────────
  address: z.object({
    line1: z.string().min(1, "Address line 1 is required"),
    line2: z.string().optional(),
    country: z.string().min(1, "Country is required"),
    state: z.string().min(1, "State is required"),
    city: z.string().min(1, "City is required"),
    pincode: z
      .string()
      .regex(/^\d{4,10}$/, "Enter a valid postal code")
      .optional()
      .or(z.literal("")),
  }),

  // ── Legal & compliance (optional) ───────────────────────────
  privacyPolicy: z
    .string()
    .url("Enter a valid URL")
    .optional()
    .or(z.literal("")),
  terms: z.string().url("Enter a valid URL").optional().or(z.literal("")),
});

export const onboardingSchema = z.object({
  // ...personalSchema.shape,
  ...companySchema.shape,
});

export type OnboardingFormData = z.infer<typeof onboardingSchema>;

// import { z } from "zod";

// export const personalSchema = z.object({
//   firstName: z.string().min(1, "First name is required"),
//   lastName: z.string().min(1, "Last name is required"),
//   email: z.email("Enter valid email"),
// });

// export const companySchema = z.object({
//   name: z.string().optional(),
//   industry: z.string().min(1, "Industry is required"),

//   address: z.object({
//     line1: z.string().optional(),
//     line2: z.string().optional(),
//     city: z.string().optional(),
//     state: z.string().optional(),
//     country: z.string().optional(),
//     pincode: z
//       .string()
//       .regex(/^\d{6}$/, "Pincode must be 6 digits")
//       .optional()
//       .or(z.literal("")),
//   }),

//   website: z.string().url("Enter valid URL").optional().or(z.literal("")),

//   phone: z.string().optional(),

//   privacyPolicy: z.url("Enter valid URL").optional().or(z.literal("")),

//   terms: z.url("Enter valid URL").optional().or(z.literal("")),
// });

// export const onboardingSchema = z.object({
//   ...personalSchema.shape,
//   ...companySchema.shape,
// });

// export type OnboardingFormData = z.infer<typeof onboardingSchema>;

/** POST /organization/onboarding body (crm-backend dtos/onboarding.dto.ts). Only `name` is required. */
export type TOnboardingRequest = {
  name: string;
  email?: string;
  industry?: string;
  companySize?: string;
  website?: string;
  phone?: string;
  currency?: string;
  taxId?: string;
  address?: { line1?: string; line2?: string; city?: string; state?: string; country?: string; pincode?: string };
  privacyPolicy?: string;
  terms?: string;
  firstName?: string;
  lastName?: string;
  jobTitle?: string;
  profilePicture?: string;
  profilePhone?: string;
  goals?: string[];
};

/** Saved unfinished onboarding (GET/PUT /organization/onboarding/draft). Strings may be partial. */
export type TOnboardingDraftRequest = {
  step: number;
  personal: Record<string, string | undefined>;
  company: Record<string, string | boolean | undefined>;
  goals: string[];
};
export type TOnboardingDraftDoc = TOnboardingDraftRequest & { updatedAt: string };
