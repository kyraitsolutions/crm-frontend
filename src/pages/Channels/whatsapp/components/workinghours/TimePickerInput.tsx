import { KyraTimeField } from "@/components/kyra";

interface Props {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  label?: string;
}

/** Working-hours time ("HH:mm"), on the Kyra time picker (never the native time input). */
const TimePickerInput = ({ value, onChange, disabled, label = "Time" }: Props) => (
  <KyraTimeField value={value} onChange={onChange} disabled={disabled} label={label} />
);

export default TimePickerInput;
