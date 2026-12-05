import type { ReactNode } from "react";

/** "KYRA ACCOUNT" overline + 32px title + description. */
export const AuthHeading = ({ title, description, overline = "Kyra account" }: { title: string; description: ReactNode; overline?: string }) => (
  <div className="flex flex-col gap-2">
    <p className="text-[11px] font-medium uppercase leading-4 tracking-[0.06em] text-ky-primary-hover">{overline}</p>
    <h1 className="font-ky-heading text-[32px] font-semibold leading-10 text-ky-text">{title}</h1>
    <p className="text-sm leading-5 text-ky-text-secondary">{description}</p>
  </div>
);
