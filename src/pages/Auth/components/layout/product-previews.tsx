import { motion, type Variants } from "framer-motion";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";
import type { TBenefitId } from "./brand-panel-parts";

// ─── Product previews (desktop brand panel) ─────────────────────────────────
// "inbox" is the Figma preview (7:254). "leads" and "campaigns" reuse the same
// card anatomy so the panel can follow the benefit that is selected.

export const panelVariants: Variants = {
  hidden: { opacity: 0, y: 8 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.5, ease: [0.22, 1, 0.36, 1], staggerChildren: 0.12, delayChildren: 0.05 } },
  exit: { opacity: 0, y: -6, transition: { duration: 0.28, ease: [0.4, 0, 1, 1] } },
};

const itemVariants: Variants = {
  hidden: { opacity: 0, y: 6 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.5, ease: [0.22, 1, 0.36, 1] } },
};

const Item = ({ children, className }: { children?: ReactNode; className?: string }) => (
  <motion.div variants={itemVariants} className={className}>
    {children}
  </motion.div>
);

const PreviewBubble = ({ children, out = false }: { children: ReactNode; out?: boolean }) => (
  <Item className={cn("w-fit max-w-[85%] rounded-[7px] px-2.5 py-1.5 text-xs leading-4 text-[#111827]", out ? "self-end bg-[#D9FDD3]" : "bg-[#F3F4F6]")}>
    {children}
  </Item>
);

const StagePill = ({ children, tone }: { children: ReactNode; tone: "success" | "info" | "warning" }) => (
  <span
    className={cn(
      "rounded-full px-2 py-0.5 text-[11px] font-medium leading-4",
      tone === "success" && "bg-[#DCFCE7] text-[#15803D]",
      tone === "info" && "bg-[#DBEAFE] text-[#1D4ED8]",
      tone === "warning" && "bg-[#FEF3C7] text-[#B45309]",
    )}
  >
    {children}
  </span>
);

const PreviewHeader = ({ title, meta }: { title: string; meta: string }) => (
  <Item className="flex items-center justify-between">
    <p className="text-sm font-medium leading-5 text-[#111827]">{title}</p>
    <p className="text-xs leading-4 text-[#15803D]">{meta}</p>
  </Item>
);

const Divider = () => <Item className="h-px bg-[#E5E7EB]" />;

export const PREVIEWS: Record<TBenefitId, { title: string; body: ReactNode }> = {
  inbox: {
    title: "Kyra inbox",
    body: (
      <>
        <PreviewHeader title="Aarohi Retail" meta="WhatsApp" />
        <Divider />
        <PreviewBubble>Hi! Is the linen set still available?</PreviewBubble>
        <PreviewBubble out>Yes, it’s in stock! I can share the link.</PreviewBubble>
      </>
    ),
  },
  leads: {
    title: "Kyra leads",
    body: (
      <>
        <PreviewHeader title="New leads today" meta="+18 vs yesterday" />
        <Divider />
        {[
          { name: "Rahul Verma", source: "Google Ads", stage: "Qualified", tone: "success" as const },
          { name: "Meera Iyer", source: "Website", stage: "Contacted", tone: "info" as const },
          { name: "Arjun Patel", source: "WhatsApp", stage: "New", tone: "warning" as const },
        ].map((lead) => (
          <Item key={lead.name} className="flex items-center justify-between">
            <p className="text-xs leading-4 text-[#111827]">
              {lead.name} <span className="text-[#6B7280]">· {lead.source}</span>
            </p>
            <StagePill tone={lead.tone}>{lead.stage}</StagePill>
          </Item>
        ))}
      </>
    ),
  },
  campaigns: {
    title: "Kyra campaigns",
    body: (
      <>
        <PreviewHeader title="Diwali offer" meta="WhatsApp" />
        <Divider />
        <Item className="grid grid-cols-3 gap-2">
          {[
            { label: "Delivered", value: "2,280" },
            { label: "Read", value: "1,912" },
            { label: "Replied", value: "341" },
          ].map((stat) => (
            <div key={stat.label}>
              <p className="text-[11px] leading-4 text-[#6B7280]">{stat.label}</p>
              <p className="text-sm font-medium leading-5 tabular-nums text-[#111827]">{stat.value}</p>
            </div>
          ))}
        </Item>
        <Item className="h-1.5 overflow-hidden rounded-full bg-[#F3F4F6]">
          <motion.div
            className="h-full origin-left rounded-full bg-ky-primary"
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 0.84 }}
            transition={{ duration: 1.4, delay: 0.35, ease: [0.22, 1, 0.36, 1] }}
          />
        </Item>
      </>
    ),
  },
};
