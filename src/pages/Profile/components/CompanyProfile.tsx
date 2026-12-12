import { Button } from "@/components/ui/button";
import InputRow from "./InputRow";
import { KyraPhoneField, toE164 } from "@/components/kyra";
import { KyraAddressFields } from "@/components/kyra/kyra-address-fields";
import CompanyLogo from "./CompanyLogo";

const CompanyProfileForm = ({
  formData,
  setFormData,
  onCancel,
  onSave,
  isEdit,
  phoneError,
  onPhoneEdited,
  addressErrors,
  onAddressEdited,
}: any) => {

  return (
    <div className="bg-white! rounded-2xl p-10 max-w-5xl mx-auto">
      <CompanyLogo
        name={formData.companyName}
        logo={formData.logoUrl}
        setFormData={setFormData}
        isEdit={isEdit}
      />

      <div className="space-y-4 mt-6">
        <InputRow
          {...{ formData, setFormData }}
          label="Company Name"
          name="name"
        />
        {/* Same address block as onboarding: Country → State → City → lines → PIN (checked). */}
        <KyraAddressFields
          className="grid gap-4 md:grid-cols-2"
          value={{
            country: formData.address?.country ?? "",
            state: formData.address?.state ?? "",
            city: formData.address?.city ?? "",
            line1: formData.address?.line1 ?? "",
            line2: formData.address?.line2 ?? "",
            pincode: formData.address?.pincode ?? "",
          }}
          errors={addressErrors}
          onChange={(patch) => {
            setFormData((current: any) => ({ ...current, address: { ...current.address, ...patch } }));
            onAddressEdited?.(Object.keys(patch));
          }}
        />

        <InputRow
          {...{ formData, setFormData }}
          label="Website URL"
          name="website"
        />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-y-4">
          <div className="grid grid-cols-[180px_1fr] items-start w-full">
            <label htmlFor="company-phone" className="text-sm text-slate-600 text-right pr-6 mt-2">
              Phone
            </label>
            {/* Shows the stored number as E.164; one the field can't read is kept until replaced. */}
            <KyraPhoneField
              id="company-phone"
              ariaLabel="Phone"
              value={/^\+\d*$/.test(formData.phone || "") ? formData.phone : toE164(formData.phone)}
              onChange={(phone) => {
                setFormData({ ...formData, phone });
                onPhoneEdited?.();
              }}
              error={phoneError}
              validationLabel="company phone number"
              inputClassName="h-10 rounded border-slate-200 focus-visible:ring-0 focus-visible:border-primary"
              triggerClassName="h-10 rounded border-slate-200"
            />
          </div>
          <InputRow
            {...{ formData, setFormData }}
            label="Industry"
            name="industry"
          />
        </div>

        <InputRow
          {...{ formData, setFormData }}
          label="Privacy Policy"
          name="privacyPolicy"
        />
        <InputRow
          {...{ formData, setFormData }}
          label="Terms"
          name="terms"
        />
      </div>

      <div className="flex justify-center gap-4 mt-10">
        <Button onClick={onSave} className="rounded-2xl">
          Update
        </Button>
        <Button variant="outline" onClick={onCancel} className="rounded-2xl">
          Cancel
        </Button>
      </div>
    </div>
  );
};

export default CompanyProfileForm;
