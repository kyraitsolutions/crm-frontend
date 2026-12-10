import { KyraCombobox } from "@/components/kyra/kyra-combobox";
import { TIMEZONE_OPTIONS } from "../../utils/defaultSchedule";

interface Props {
  value: string;
  onChange: (value: string) => void;
}

const TimezoneSelect = ({ value, onChange }: Props) => {
  const options = TIMEZONE_OPTIONS.some((item) => item.value === value)
    ? TIMEZONE_OPTIONS
    : [{ value, label: value }, ...TIMEZONE_OPTIONS];

  return (
    <div className="w-full flex items-center gap-6">
      <label className="text-sm">Timezone</label>

      <KyraCombobox value={value} onValueChange={onChange} options={options.map((option) => ({ value: String(option.value), label: String(option.label) }))} aria-label="Time zone" />
    </div>
  );
};

export default TimezoneSelect;
