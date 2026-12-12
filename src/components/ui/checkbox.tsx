import * as React from "react"
import * as CheckboxPrimitive from "@radix-ui/react-checkbox"
import { CheckIcon } from "lucide-react"

import { cn } from "@/lib/utils"

function Checkbox({
  className,
  ...props
}: React.ComponentProps<typeof CheckboxPrimitive.Root>) {
  return (
    <CheckboxPrimitive.Root
      data-slot="checkbox"
      className={cn(
        // Same look as KyraCheckbox (components/kyra/kyra-checkbox.tsx): 18px, brand fill + white tick.
        "peer size-[18px] shrink-0 rounded-[5px] border border-ky-border-strong bg-ky-bg-surface outline-none transition-[background-color,border-color] duration-150 hover:border-ky-primary focus-visible:ring-[3px] focus-visible:ring-ky-ring data-[state=checked]:border-ky-primary data-[state=checked]:bg-ky-primary data-[state=checked]:text-ky-primary-foreground aria-invalid:border-ky-danger disabled:cursor-not-allowed disabled:opacity-50",
        className
      )}
      {...props}
    >
      <CheckboxPrimitive.Indicator
        data-slot="checkbox-indicator"
        className="flex items-center justify-center text-current transition-none"
      >
        <CheckIcon strokeWidth={3} className="size-3" />
      </CheckboxPrimitive.Indicator>
    </CheckboxPrimitive.Root>
  )
}

export { Checkbox }
