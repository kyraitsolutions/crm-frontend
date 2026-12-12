import { KyraCountrySelect } from "@/components/kyra";

interface ICountryCodeSelectProps {
  /** ISO country ("IN"). */
  value?: string;
  onChange: (value: string) => void;
  id?: string;
}

/** Flag + calling code picker (searchable). Kept for older forms; new forms use `KyraPhoneField`. */
export const CountryCodeSelect = ({ value, onChange, id }: ICountryCodeSelectProps) => (
  <KyraCountrySelect
    id={id}
    aria-label="Country code"
    value={value ?? ""}
    onValueChange={onChange}
    compact
    className="w-full"
  />
);
