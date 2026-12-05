import { clsx, type ClassValue } from "clsx"
import { extendTailwindMerge } from "tailwind-merge"

// Teach tailwind-merge the Kyra design-system scales (src/styles/kyra-tokens.css), so
// `rounded-ky-md` / `shadow-ky-md` passed via className override a component's own
// `rounded-md` / `shadow-xs` instead of both classes being kept.
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      radius: ["ky-sm", "ky-md", "ky-lg", "ky-xl"],
      shadow: ["ky-xs", "ky-md", "ky-xl"],
    },
  },
})

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}
