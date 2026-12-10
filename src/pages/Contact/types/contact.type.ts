import {z} from "zod";
import { phoneSchema } from "@/utils/phone.utils";




export const ContactStatusSchema=z.enum([
    "subscribed" , "unsubscribed" ,"bounced"
])
export const ContactSourcesSchema=z.enum(["chatbot", "webform", "google_ads", "manual", "import","instagram","whatsapp","facebook","webhook","website"]);
export const ContactFormSchema = z.object({
    accountId: z.string(),
    name: z.string().min(1, "Name is required"),
    email: z
        .string()
        .trim()
        .optional()
        .refine(
            (val) => !val || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val),
            "Invalid email",
        ),
    // E.164 from KyraPhoneField ("+919876543210").
    phone: phoneSchema({ required: true, label: "mobile number" }),
    status: ContactStatusSchema,
    source: ContactSourcesSchema,
    tags: z.string().optional(),
});
export const CreateContactSchema=z.object({
    accountId: z.string(),
    name:z.string().min(1, "Name is required"),
    email: z
        .string()
        .trim()
        .optional()
        .refine(
            (val) => !val || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val),
            "Invalid email",
        ),
    phone:z.string().min(10,"Phone number must have 10 digits").max(16,"Phone number is too long"),
    status:ContactStatusSchema.default("subscribed"),
    source:ContactSourcesSchema,
    tags: z
    .union([z.string(), z.array(z.string())])
    .transform((val) =>
        typeof val === "string" ? [val] : val
    )
    .nullable()
    .optional(),
})
export const ContactSchema=z.object({
    _id:z.string().optional(),
    id:z.string().optional(),
    accountId: z.string(),
    name:z.string(),
    email:z.string().nullable().optional(),
    phone:z.string().nullable().optional(),
    status:ContactStatusSchema.default("subscribed"),
    source:ContactSourcesSchema,
     tags: z
    .union([z.string(), z.array(z.string())])
    .transform((val) =>
      typeof val === "string" ? [val] : val
    )
    .nullable()
    .optional(),
    lastActivity:z.date().optional(),
    createdAt: z.date().optional(),
    updatedAt: z.date().optional(),
});

export type TContact = z.infer<typeof ContactSchema>;
export type TCreateContact = z.infer<typeof CreateContactSchema>;

/** GET /contacts/:accountId/:contactId/profile */
export type TContactProfile = {
  contact: TContact & { id: string; consent?: { marketing?: boolean }; lastActivity?: string; updatedAt?: string };
  emails: {
    id: string;
    kind: "direct" | "campaign" | "automation";
    campaignId?: string;
    name?: string;
    subject: string;
    status: string;
    at?: string;
    openedAt?: string | null;
    clickedAt?: string | null;
    bounce?: string | null;
  }[];
  stats: { emails: number; opened: number; clicked: number; lastEmailAt: string | null };
  groups: { id: string; name: string; color: string; status: string; reason?: string; since: string }[];
  health: {
    suppressed: { reason: string; source?: string; at: string } | null;
    hardBounce: boolean;
    softBounces: number;
    lastBounce: { at: string; label?: string; smtp?: string } | null;
    lastDeliveredAt: string | null;
  };
  activity: { id: string; action: string; at: string; actor: string }[];
};
