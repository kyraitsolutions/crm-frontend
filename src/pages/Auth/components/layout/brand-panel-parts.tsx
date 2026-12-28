import type { LucideIcon } from "lucide-react";
import { Megaphone, MessageCircleMore, UserRoundPlus } from "lucide-react";
import type { ReactNode } from "react";

import { LEGAL_LINKS } from "@/constants/legal-links";
import { cn } from "@/lib/utils";

// Small pieces shared by the desktop brand panel, the tablet/phone header and
// page-specific panel content (e.g. the register ID card).

export type TBenefitId = "inbox" | "leads" | "campaigns";

export const BENEFITS: { id: TBenefitId; label: string; Icon: LucideIcon }[] = [
  { id: "inbox", label: "WhatsApp inbox", Icon: MessageCircleMore },
  { id: "leads", label: "Lead tracking", Icon: UserRoundPlus },
  { id: "campaigns", label: "Campaigns", Icon: Megaphone },
];

/** Navy panel with a brand-tinted glow. Static gradients (no blur filters): cheap to paint. */
export const BRAND_PANEL_BG = {
  backgroundColor: "#0F172A",
  backgroundImage: [
    "radial-gradient(120% 70% at 0% 100%, color-mix(in srgb, var(--ky-brand-500) 22%, transparent) 0%, transparent 60%)",
    "radial-gradient(80% 50% at 100% 0%, color-mix(in srgb, var(--ky-brand-400) 10%, transparent) 0%, transparent 70%)",
  ].join(","),
};

export const Overline = ({ children, className }: { children: ReactNode; className?: string }) => (
  <p className={cn("text-[11px] font-medium uppercase leading-4 tracking-[0.06em]", className)}>{children}</p>
);

export const BenefitIcon = ({ Icon, active }: { Icon: LucideIcon; active?: boolean }) => (
  <span
    aria-hidden
    className={cn(
      "flex size-7 shrink-0 items-center justify-center rounded-[8px] transition-[background-color,color,box-shadow] duration-500",
      active
        ? "bg-ky-primary text-white shadow-[0_4px_14px_-4px_var(--ky-brand-500)]"
        : "bg-white/[0.06] text-[var(--ky-brand-400)] ring-1 ring-inset ring-white/10",
    )}
  >
    <Icon className="size-4" strokeWidth={2} />
  </span>
);

export const LegalFooter = ({ className }: { className?: string }) => (
  <p className={cn("text-xs leading-4", className)}>
    © {new Date().getFullYear()} Kyra AI CRM ·{" "}
    <a href={LEGAL_LINKS.privacy} target="_blank" rel="noreferrer" className="underline-offset-2 hover:underline">
      Privacy
    </a>{" "}
    ·{" "}
    <a href={LEGAL_LINKS.terms} target="_blank" rel="noreferrer" className="underline-offset-2 hover:underline">
      Terms
    </a>
  </p>
);
