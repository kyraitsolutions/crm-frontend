import { ImagePlus, Loader2, UserRound } from "lucide-react";
import { useRef, useState, type ChangeEvent } from "react";

import { KyraPhoneField, KyraSelectField } from "@/components/kyra";
import { AuthField, AuthOutlineButton } from "@/pages/Auth/components";
import { AVATAR_TYPES, useAvatarUpload } from "../../hooks/use-avatar-upload";
import type { TPersonalDraft } from "../../utils/onboarding-draft";
import { JOB_ROLES } from "../../utils/onboarding-options";
import { StepHeading } from "../onboarding-layout";
import { FIELD_GRID, type TStepFormProps } from "./step-types";

// Figma 01 · Personal information.
/** `defaultCountry`: ISO code for the phone picker until the number says otherwise. */
export const PersonalStep = ({ value, errors, onChange, disabled, defaultCountry }: TStepFormProps<TPersonalDraft> & { defaultCountry?: string }) => (
  <div className="flex flex-col gap-[22px]">
    <StepHeading section="Your profile" overline="Step 1 of 4" title="Personal information" description="Tell us a little about yourself." icon={UserRound} />
    <p className="-mt-2.5 text-xs leading-4 text-ky-text-secondary">
      Fields marked <span className="text-ky-danger">*</span> are required.
    </p>
    <AvatarCard url={value.profilePicture} onChange={(profilePicture) => onChange({ profilePicture })} disabled={disabled} />
    <div className={FIELD_GRID}>
      <AuthField
        id="firstName"
        icon={<UserRound />}
        label="First name"
        requirement="required"
        autoComplete="given-name"
        maxLength={60}
        value={value.firstName}
        error={errors.firstName}
        disabled={disabled}
        onChange={(e) => onChange({ firstName: e.target.value })}
      />
      <AuthField
        id="lastName"
        icon={<UserRound />}
        label="Last name"
        requirement="optional"
        autoComplete="family-name"
        maxLength={60}
        value={value.lastName}
        error={errors.lastName}
        disabled={disabled}
        onChange={(e) => onChange({ lastName: e.target.value })}
      />
      <KyraPhoneField
        id="phone"
        label="Phone"
        requirement="optional"
        defaultCountry={defaultCountry}
        value={value.phone}
        error={errors.phone}
        disabled={disabled}
        onChange={(phone) => onChange({ phone })}
      />
      <KyraSelectField
        id="jobTitle"
        label="Role"
        requirement="optional"
        placeholder="Select your role"
        options={JOB_ROLES}
        value={value.jobTitle}
        disabled={disabled}
        onValueChange={(jobTitle) => onChange({ jobTitle })}
      />
    </div>
  </div>
);

const AvatarCard = ({ url, onChange, disabled }: { url: string; onChange: (url: string) => void; disabled?: boolean }) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const { upload, uploading, progress } = useAvatarUpload();
  const [error, setError] = useState<string>();

  const onPick = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = ""; // picking the same file again still fires change
    if (!file) return;
    setError(undefined);
    const result = await upload(file);
    if (result.url) onChange(result.url);
    else setError(result.error);
  };

  return (
    <section aria-label="Profile photo" className="flex flex-col gap-2.5 rounded-[14px] border border-ky-border bg-ky-bg-surface p-4">
      <div className="flex items-center gap-3">
        <div className="flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-ky-md bg-ky-primary-subtle text-ky-primary-hover">
          {uploading ? (
            <Loader2 className="size-[18px] animate-spin" aria-hidden />
          ) : url ? (
            <img src={url} alt="Your profile photo" className="size-full object-cover" />
          ) : (
            <ImagePlus className="size-[18px]" aria-hidden />
          )}
        </div>
        <div className="flex min-w-0 flex-col gap-1">
          <p className="text-sm font-medium leading-5 text-ky-text">
            Profile photo <span className="text-xs font-normal leading-4 text-ky-text-secondary">(optional)</span>
          </p>
          <p className="text-xs leading-4 text-ky-text-secondary">Add a photo to personalize your profile.</p>
        </div>
      </div>
      <div className="flex items-center gap-3.5">
        <AuthOutlineButton className="w-auto px-4" disabled={disabled || uploading} onClick={() => inputRef.current?.click()}>
          {uploading ? `Uploading ${progress}%` : url ? "Change photo" : "Upload photo"}
        </AuthOutlineButton>
        {url && !uploading && (
          <button
            type="button"
            disabled={disabled}
            onClick={() => onChange("")}
            className="rounded-ky-sm text-xs leading-4 text-ky-primary-hover hover:underline focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ky-ring"
          >
            Remove
          </button>
        )}
      </div>
      {error && (
        <p role="alert" className="text-xs leading-4 text-ky-danger">
          {error}
        </p>
      )}
      <input ref={inputRef} type="file" accept={AVATAR_TYPES.join(",")} className="hidden" onChange={onPick} data-testid="avatar-input" />
    </section>
  );
};
