import { z } from "zod";

export type Keys<T> = keyof T & string;

export type Path<T> =
  | Keys<T>
  | {
      [K in Keys<T>]:
        NonNullable<T[K]> extends object
          ? `${K}.${Keys<NonNullable<T[K]>>}`
          : never;
    }[Keys<T>]
  | {
      [K in Keys<T>]:
        NonNullable<T[K]> extends object
          ? {
              [P in Keys<NonNullable<T[K]>>]:
                NonNullable<NonNullable<T[K]>[P]> extends object
                  ? `${K}.${P}.${Keys<NonNullable<NonNullable<T[K]>[P]>>}`
                  : never;
            }[Keys<NonNullable<T[K]>>]
          : never;
    }[Keys<T>];
const LeadDeviceSchema = z.object({
  /** mobile | tablet | desktop | bot | server (sent by a program, not a browser) */
  type: z.string().optional(),
  browser: z.string().optional(),
  browserVersion: z.string().optional(),
  os: z.string().optional(),
  osVersion: z.string().optional(),
  brand: z.string().optional(),
  model: z.string().optional(),
  /** The app whose built-in browser opened the page: Instagram, Facebook, WhatsApp… */
  inApp: z.string().optional(),
});

const LeadPageSchema = z.object({
  url: z.string().optional(),
  title: z.string().optional(),
  host: z.string().optional(),
  path: z.string().optional(),
  referrer: z.string().optional(),
  landingPage: z.string().optional(),
});

const LeadAttributionSchema = z.object({
  channel: z.string().optional(),
  source: z.string().optional(),
  medium: z.string().optional(),
  campaign: z.string().optional(),
  term: z.string().optional(),
  content: z.string().optional(),
  gclid: z.string().optional(),
  fbclid: z.string().optional(),
  msclkid: z.string().optional(),
  ttclid: z.string().optional(),
  firstTouch: z
    .object({
      source: z.string().optional(),
      medium: z.string().optional(),
      campaign: z.string().optional(),
      landingPage: z.string().optional(),
      referrer: z.string().optional(),
      at: z.string().nullable().optional(),
    })
    .optional(),
});

const LeadVisitorSchema = z.object({
  firstVisitAt: z.string().nullable().optional(),
  visits: z.number().optional(),
  pagesViewed: z.number().optional(),
  language: z.string().optional(),
  timezone: z.string().optional(),
  screen: z.string().optional(),
});

export const LeadSchema = z.object({
  id: z.string().min(1),
  accountId: z.string().min(1),
  profileImage: z.string().optional(),
  name: z.string().min(1),
  email: z.string().optional(), // can be empty string
  phone: z.string().optional(),
  message: z.string().optional(),
  description: z.string().optional(),
  company: z.string().optional(),
  title: z.string().optional(),
  website: z.string().optional(),
  mobile: z.string().optional(),
  customFields: z.record(z.string(), z.any()).optional(), // empty object allowed
  stage: z.string().min(1),
  status: z.string().min(1),
  source: z.object({
    name: z.string().min(1),
    url: z.string().optional(),
    formId: z.string().optional(),
    chatbotId: z.string().optional(),
    /** Incoming webhook: the API token that sent the lead. */
    webhookId: z.string().optional(),
  }),
  assignedTo: z.object({
    userId: z.string().min(1),
    firstName: z.string().min(1),
    profilePicture: z.string(),
  }),
  tags: z.array(z.any()).optional(), // can refine later if needed
  notes: z
    .array(
      z.object({
        activitySource: z.enum([
          "phone_call",
          "message",
          "note",
          "email",
          "whatsapp",
        ]),
        attachment: z.string(),
        message: z.string(),
        createdBy: z.string().optional(),
        createdAt: z.string().refine((val) => !isNaN(Date.parse(val)), {
          message: "Invalid date",
        }),
      }),
    )
    .optional(),
  emails: z.array(z.any()).optional(),
  attachments: z.array(z.string()).optional(),
  meta: z
    .object({
      ip: z.string().optional(),
      userAgent: z.string().optional(),
      location: z
        .object({
          address: z.string().optional(),
          country: z.string().optional(),
          city: z.string().optional(),
          region: z.string().optional(),
          regionCode: z.string().optional(),
          countryCode: z.string().optional(),
          postalCode: z.string().optional(),
          timezone: z.string().optional(),
          isp: z.string().optional(),
          source: z.string().optional(),
          coordinates: z
            .object({
              lat: z.number().nullable().optional(),
              lng: z.number().nullable().optional(),
            })
            .optional(),
        })
        .optional(),
      // Where an outside lead came from (lead form, chat widget, webhook). Only known values are sent.
      device: LeadDeviceSchema.optional(),
      page: LeadPageSchema.optional(),
      attribution: LeadAttributionSchema.optional(),
      visitor: LeadVisitorSchema.optional(),
    })
    .optional(),
  createdAt: z.string().refine((val) => !isNaN(Date.parse(val)), {
    message: "Invalid date",
  }),
  updatedAt: z.string().refine((val) => !isNaN(Date.parse(val)), {
    message: "Invalid date",
  }),
});

export const BasicNumberSchema = z.object({
  intakeLeads: z.number(),
  qualifiedLeads: z.number(),
  conversionRate: z.number(),
  convertedLeads: z.number(),
});

export const CreateLeadSchema = z.object({
  name: z.string().min(1).optional(),
  email: z.string().optional(), // can be empty string
  phone: z.string().optional(),
  message: z.string().optional(),
  description: z.string().optional(),
  company: z.string().optional(),
  title: z.string().optional(),
  website: z.string().optional(),
  mobile: z.string().optional(),
  customFields: z.record(z.string(), z.any()).optional(), // empty object allowed
  stage: z.string().min(1).optional(),
  status: z.string().min(1).optional(),
  source: z
    .object({
      name: z.string().min(1).optional(),
      url: z.string().optional(),
      formId: z.string().optional(),
      chatbotId: z.string().optional(),
    })
    .optional(),
  tags: z.array(z.any()).optional(),
  notes: z
    .array(
      z.object({
        activitySource: z
          .enum(["phone_call", "message", "note", "email", "whatsapp"])
          .optional(),
        attachment: z.string().optional(),
        message: z.string().optional(),
        createdBy: z.string().optional(),
        createdAt: z
          .string()
          .refine((val) => !isNaN(Date.parse(val)), { message: "Invalid date" })
          .optional(),
      }),
    )
    .optional(),
});

export type ILead = z.infer<typeof LeadSchema>;
export type BasicNumber = z.infer<typeof BasicNumberSchema>;
export type ICreateLead = z.infer<typeof CreateLeadSchema>;
