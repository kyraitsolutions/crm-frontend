import { cn } from "@/lib/utils";

type TKyraRadioGroupProps<T extends string> = {
  label: string;
  value: T;
  onValueChange: (value: T) => void;
  options: { value: T; label: string }[];
};

/** 18px circle, pink ring + dot when selected. Matches KyraCheckbox. */
export const KyraRadioGroup = <T extends string>({ label, value, onValueChange, options }: TKyraRadioGroupProps<T>) => (
  <div role="radiogroup" aria-label={label} className="flex items-center gap-5">
    {options.map((option) => {
      const selected = option.value === value;
      return (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={selected}
          onClick={() => onValueChange(option.value)}
          className="group flex items-center gap-2 rounded-[6px] py-1 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ky-ring"
        >
          <span
            aria-hidden
            className={cn(
              "flex size-[18px] items-center justify-center rounded-full border bg-ky-bg-surface transition-colors duration-150",
              selected ? "border-ky-primary" : "border-ky-border-strong group-hover:border-ky-primary",
            )}
          >
            <span
              className={cn(
                "size-2 rounded-full bg-ky-primary transition-[opacity,transform] duration-150",
                selected ? "scale-100 opacity-100" : "scale-50 opacity-0",
              )}
            />
          </span>
          <span className="text-sm font-medium leading-5 text-ky-text">{option.label}</span>
        </button>
      );
    })}
  </div>
);
