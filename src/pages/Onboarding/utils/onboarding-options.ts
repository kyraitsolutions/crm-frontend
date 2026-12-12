import { Bot, Headset, Mail, TrendingUp, type LucideIcon } from "lucide-react";
import type { IconType } from "react-icons";
import { FaWhatsapp } from "react-icons/fa6";

import type { TSelectOption } from "@/components/kyra";

// Values must match crm-backend/src/dtos/onboarding.dto.ts (COMPANY_SIZES, WORKSPACE_GOALS).

export const JOB_ROLES: TSelectOption[] = [
  { value: "Founder / Owner", label: "Founder / Owner" },
  { value: "Sales", label: "Sales" },
  { value: "Marketing", label: "Marketing" },
  { value: "Customer support", label: "Customer support" },
  { value: "Operations", label: "Operations" },
  { value: "Other", label: "Other" },
];

export const INDUSTRIES: TSelectOption[] = [
  "Retail",
  "E-commerce",
  "Education",
  "Real estate",
  "Healthcare",
  "Hospitality & travel",
  "Financial services",
  "IT & software",
  "Manufacturing",
  "Professional services",
  "Other",
].map((name) => ({ value: name, label: name }));

export const COMPANY_SIZES: TSelectOption[] = [
  { value: "1-10", label: "1–10 employees" },
  { value: "11-50", label: "11–50 employees" },
  { value: "51-200", label: "51–200 employees" },
  { value: "201-500", label: "201–500 employees" },
  { value: "500+", label: "500+ employees" },
];

export const CURRENCIES: TSelectOption[] = [
  { value: "INR", label: "₹ INR" },
  { value: "USD", label: "$ USD" },
  { value: "EUR", label: "€ EUR" },
  { value: "GBP", label: "£ GBP" },
  { value: "AED", label: "AED" },
  { value: "SGD", label: "S$ SGD" },
  { value: "AUD", label: "A$ AUD" },
  { value: "CAD", label: "C$ CAD" },
];

export type TGoal = "sales_leads" | "customer_support" | "whatsapp_marketing" | "email_marketing" | "chatbots";

export const GOALS: { value: TGoal; title: string; description: string; icon: LucideIcon | IconType }[] = [
  { value: "sales_leads", title: "Sales & leads", description: "Organize leads and follow up on opportunities.", icon: TrendingUp },
  { value: "customer_support", title: "Customer support", description: "Keep customer conversations in one inbox.", icon: Headset },
  { value: "whatsapp_marketing", title: "WhatsApp marketing", description: "Send campaigns through WhatsApp.", icon: FaWhatsapp },
  { value: "email_marketing", title: "Email marketing", description: "Create and send email campaigns.", icon: Mail },
  { value: "chatbots", title: "Chatbots", description: "Automate common conversations.", icon: Bot },
];
