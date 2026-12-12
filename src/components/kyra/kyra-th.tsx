import type { LucideIcon } from "lucide-react";
import type { ThHTMLAttributes } from "react";

import { cn } from "@/lib/utils";

/** Table header cell with a small icon before the label (Name, Phone, Email, Status…). */
export function KyraTh({
  icon: Icon,
  children,
  className,
  ...rest
}: ThHTMLAttributes<HTMLTableCellElement> & { icon?: LucideIcon }) {
  return (
    <th scope="col" className={cn("font-medium", className)} {...rest}>
      <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
        {Icon && <Icon className="size-3.5 shrink-0 opacity-70" aria-hidden />}
        {children}
      </span>
    </th>
  );
}
