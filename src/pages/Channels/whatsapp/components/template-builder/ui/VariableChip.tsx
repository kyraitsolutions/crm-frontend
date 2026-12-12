import React from "react";

interface VariableChipProps {
  label: string;
  onClick: () => void;
  variant?: "default" | "custom";
}

export const VariableChip: React.FC<VariableChipProps> = ({
  label,
  onClick,
  variant = "default",
}) => {
  const baseClass =
    "px-2.5 py-1 rounded-full border text-xs transition-colors cursor-pointer";
  const variantClass =
    variant === "custom"
      ? "border-[var(--ky-primary-subtle-border)] text-[var(--ky-primary-text)] hover:bg-[var(--ky-primary-subtle)]"
      : "border-[var(--ky-border)] text-[var(--ky-text)] hover:border-[var(--ky-brand-solid)] hover:text-[var(--ky-primary-text)] hover:bg-[var(--ky-primary-subtle)]";

  return (
    <button className={`${baseClass} ${variantClass}`} onClick={onClick}>
      {label}
    </button>
  );
};
