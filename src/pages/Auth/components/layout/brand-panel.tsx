import { motion } from "framer-motion";
import { memo, type ReactNode } from "react";

import { KyraLogo } from "@/components/kyra";
import { fadeUp, staggerContainer } from "@/lib/motion";
import { BenefitShowcase } from "./benefit-showcase";
import { BENEFITS, BRAND_PANEL_BG, BenefitIcon, LegalFooter, Overline } from "./brand-panel-parts";

// Figma: "N1 · Authentication · Light" → layout 7:5 (desktop), 7:9 (tablet), 7:13 (phone).

/** Desktop left panel: logo + page-specific content (defaults to the benefit showcase) + footer. */
export const BrandPanel = ({ children }: { children?: ReactNode }) => (
  <aside className="relative hidden w-1/2 flex-col overflow-hidden px-[78px] py-14 lg:flex" style={BRAND_PANEL_BG}>
    <motion.div
      className="my-auto flex flex-col gap-[30px]"
      variants={staggerContainer(0.1)}
      initial="hidden"
      animate="visible"
    >
      <motion.div variants={fadeUp}>
        <KyraLogo />
      </motion.div>
      {children ?? <BenefitShowcase />}
    </motion.div>
    <LegalFooter className="pt-8 text-slate-400" />
  </aside>
);


/** Tablet (md) header and phone bar. Hidden on desktop. */
export const CompactBrandHeader = memo(() => (
  <header className="px-6 py-5 md:flex md:flex-col md:gap-3 md:px-10 md:py-6 lg:hidden" style={BRAND_PANEL_BG}>
    <KyraLogo />
    <div className="hidden flex-col gap-[7px] md:flex">
      <Overline className="text-slate-400">Built for customer teams</Overline>
      <p className="font-ky-heading text-2xl font-semibold leading-8 text-white">
        Every conversation, lead and campaign in one place
      </p>
    </div>
    <ul className="hidden items-center gap-6 md:flex">
      {BENEFITS.map(({ id, label, Icon }) => (
        <li key={id} className="flex items-center gap-2 text-sm font-medium leading-5 text-white">
          <BenefitIcon Icon={Icon} />
          {label}
        </li>
      ))}
    </ul>
  </header>
));
CompactBrandHeader.displayName = "CompactBrandHeader";
