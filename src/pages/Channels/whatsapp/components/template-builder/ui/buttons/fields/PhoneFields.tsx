import { KyraPhoneField } from "@/components/kyra";
import type { TTemplateButton } from "@/pages/Channels/whatsapp/types/templates";
import { useTemplateButtons } from "../buttons-field.context";

interface IPhoneFieldsProps {
  button: TTemplateButton;
}

// The button keeps its three parts (country "IN", countryCode "+91", phoneNumber national
// digits); the mappers send `${countryCode}${phoneNumber}` to Meta.
export function PhoneFields({ button }: IPhoneFieldsProps) {
  const { updateButton } = useTemplateButtons();
  const national = (button.phoneNumber || "").replace(/\D/g, "");
  const value = national ? `${button.countryCode || "+91"}${national}` : "";
  const error = button.errors?.countryCode || button.errors?.phoneNumber;

  return (
    <div className="col-span-5 space-y-1.5">
      <label htmlFor={`template-button-phone-${button.id}`} className="text-sm font-medium">
        Phone number
      </label>
      <KyraPhoneField
        id={`template-button-phone-${button.id}`}
        defaultCountry={button.country || undefined}
        value={value}
        onChange={(_, parts) =>
          updateButton(button.id, {
            country: parts.country,
            countryCode: parts.callingCode,
            phoneNumber: parts.nationalNumber,
          })
        }
        placeholder="98765 43210"
        error={error}
        inputClassName="rounded-xl"
        triggerClassName="rounded-xl"
      />
    </div>
  );
}
