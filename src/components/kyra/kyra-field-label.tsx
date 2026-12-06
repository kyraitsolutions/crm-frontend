export type TRequirement = "required" | "optional";

/**
 * Field label + "*" (required) or "Optional" tag.
 * The marker sits outside <label> so the accessible name stays "Company name";
 * required-ness reaches screen readers through `aria-required` on the control.
 */
export const KyraFieldLabel = ({ htmlFor, label, requirement }: { htmlFor?: string; label: string; requirement?: TRequirement }) => (
  <div className="flex items-baseline gap-1">
    <label htmlFor={htmlFor} className="w-fit text-sm font-medium leading-5 text-ky-text">
      {label}
    </label>
    {requirement === "required" && (
      <span aria-hidden className="text-sm font-medium leading-5 text-ky-danger">
        *
      </span>
    )}
    {requirement === "optional" && <span className="text-xs leading-4 text-ky-text-secondary">(optional)</span>}
  </div>
);
