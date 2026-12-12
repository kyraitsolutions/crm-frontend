import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

type TProps = {
  title: string;
  description: ReactNode;
  overline?: string;
  /** "center" under an illustration (Figma recovery screens). */
  align?: "start" | "center";
};

/** "KYRA ACCOUNT" overline + 32px title + description. */
export const AuthHeading = ({ title, description, overline = "Kyra account", align = "start" }: TProps) => (
  <div className={cn("flex flex-col gap-2", align === "center" && "items-center text-center")}>
    <p className="text-[11px] font-medium uppercase leading-4 tracking-[0.06em] text-ky-primary-hover">{overline}</p>
    <h1 className="font-ky-heading text-2xl font-semibold leading-8 sm:text-[28px] sm:leading-9 text-ky-text">{title}</h1>
    <p className="text-sm leading-5 text-ky-text-secondary">{description}</p>
  </div>
);
