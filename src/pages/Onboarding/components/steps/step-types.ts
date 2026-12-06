export type TFieldErrors<T> = Partial<Record<keyof T, string>>;

/** Controlled step form: the page owns the draft and the errors. */
export type TStepFormProps<T> = {
  value: T;
  errors: TFieldErrors<T>;
  onChange: (patch: Partial<T>) => void;
  disabled?: boolean;
};

// Field grids follow the form's width (container queries; see OnboardingLayout):
// 1 column on phones, 2 from 576px, 3 from 960px (wide screens).
export const FIELD_GRID = "grid gap-[22px] @xl:grid-cols-2 @xl:gap-x-4";
export const FIELD_GRID_WIDE = `${FIELD_GRID} @[60rem]:grid-cols-3`;
/** Card lists (goals, channels): one column, two on wide screens. */
export const CARD_GRID = "grid gap-[22px] @[60rem]:grid-cols-2 @[60rem]:gap-4";
