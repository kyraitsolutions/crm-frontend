import { KyraCheckbox, KyraFieldLabel, KyraPhoneField, KyraSelectField, kyraInputClass } from "@/components/kyra";
import { cn } from "@/lib/utils";

import type { TPublicField } from "./lead-form.api";

/**
 * The form's fields, drawn the same in the builder's preview and on the public page.
 * `values` / `errors` are keyed by field key; `onChange` is left out in the preview.
 */
export function LeadFormFields({
  fields,
  values,
  errors = {},
  onChange,
  idPrefix = "lf",
}: {
  fields: TPublicField[];
  values: Record<string, unknown>;
  errors?: Record<string, string>;
  onChange?: (key: string, value: unknown) => void;
  idPrefix?: string;
}) {
  const preview = !onChange;
  const set = (key: string, value: unknown) => onChange?.(key, value);
  return (
    <div className="flex flex-col gap-4">
      {fields.map((field) => {
        const id = `${idPrefix}-${field.key}`;
        const error = errors[field.key];
        const requirement = field.required ? "required" : "optional";
        const text = typeof values[field.key] === "string" ? (values[field.key] as string) : "";
        const describedBy = error ? `${id}-error` : undefined;
        const message = error ? (
          <p id={`${id}-error`} className="text-xs leading-4 text-ky-danger">
            {error}
          </p>
        ) : null;

        if (field.type === "checkbox" || field.type === "consent") {
          return (
            <div key={field.key} className="flex flex-col gap-1">
              <KyraCheckbox id={id} checked={values[field.key] === true} onCheckedChange={(checked) => set(field.key, checked)} label={field.label} invalid={!!error} />
              {message}
            </div>
          );
        }
        if (field.type === "phone") {
          return (
            <KyraPhoneField
              key={field.key}
              id={id}
              label={field.label}
              requirement={requirement}
              value={text}
              onChange={(value) => set(field.key, value)}
              error={error}
              disabled={preview}
            />
          );
        }
        if (field.type === "dropdown") {
          return (
            <KyraSelectField
              key={field.key}
              id={id}
              label={field.label}
              requirement={requirement}
              options={field.options.map((option) => ({ value: option, label: option }))}
              value={text}
              onValueChange={(value) => set(field.key, value)}
              placeholder={field.placeholder || "Choose one"}
              error={error}
              disabled={preview}
            />
          );
        }
        return (
          <div key={field.key} className="flex min-w-0 flex-col gap-1.5">
            <KyraFieldLabel htmlFor={id} label={field.label} requirement={requirement} />
            {field.type === "textarea" ? (
              <textarea
                id={id}
                rows={4}
                value={text}
                readOnly={preview}
                placeholder={field.placeholder}
                aria-invalid={!!error || undefined}
                aria-describedby={describedBy}
                onChange={(event) => set(field.key, event.target.value)}
                className={cn(kyraInputClass, "h-auto min-h-24 resize-y py-2")}
              />
            ) : (
              <input
                id={id}
                type={field.type === "email" ? "email" : "text"}
                inputMode={field.type === "email" ? "email" : undefined}
                autoComplete={field.key === "name" ? "name" : field.key === "email" ? "email" : field.key === "company" ? "organization" : undefined}
                value={text}
                readOnly={preview}
                placeholder={field.placeholder}
                aria-invalid={!!error || undefined}
                aria-describedby={describedBy}
                onChange={(event) => set(field.key, event.target.value)}
                className={kyraInputClass}
              />
            )}
            {message}
          </div>
        );
      })}
    </div>
  );
}
