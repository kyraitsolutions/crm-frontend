import { KyraCombobox } from "@/components/kyra/kyra-combobox";
import { BUTTON_TYPE_CONFIG } from "@/pages/Channels/whatsapp/constants/template.constants";
import type {
  ButtonKind,
  TTemplateButton,
} from "@/pages/Channels/whatsapp/types/templates";
import { useTemplateButtons } from "../buttons-field.context";

interface Props {
  button: TTemplateButton;
}

const CTA_OPTIONS: {
  value: ButtonKind;
  label: string;
}[] = [
  { value: "URL", label: "Visit website" },
  { value: "CALL_ON_WHATSAPP", label: "Call on WhatsApp" },
  { value: "PHONE_NUMBER", label: "Call Phone Number" },
  { value: "COPY_CODE", label: "Copy offer code" },
];

export function TypeOfActionField({ button }: Props) {
  const { allowedKinds, changeButtonKind, buttons } = useTemplateButtons();

  const options = CTA_OPTIONS.filter((option) => {
    if (allowedKinds === null) return true;
    return allowedKinds.includes(option.value);
  });

  return (
    <div className="col-span-3 space-y-1.5">
      <label className="text-sm font-medium text-[var(--ky-text)]">Type of action</label>

      <KyraCombobox
        aria-label="Type of action"
        value={button.kind}
        onValueChange={(value) => changeButtonKind(button.id, value as ButtonKind)}
        options={options.map((option) => {
          // A kind other buttons already use up to its limit can't be picked here.
          const usedByOthers = buttons.filter((item) => item.id !== button.id && item.kind === option.value).length;
          const full = option.value !== button.kind && usedByOthers >= BUTTON_TYPE_CONFIG[option.value].maxCount;
          return { value: option.value, label: option.label, disabled: full, hint: full ? "Limit reached" : undefined };
        })}
      />
    </div>
  );
}
