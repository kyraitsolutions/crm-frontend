import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Loader2 } from "lucide-react";

import { KyraCombobox, KyraFieldLabel, KyraPhoneField, kyraInputClass, toE164, validatePhone, type TComboboxOption } from "@/components/kyra";
import { cn } from "@/lib/utils";
import { userProfileService } from "@/pages/Profile/UserProfile/service/userprofile.service";
import { ToastMessageService } from "@/services";
import { mediaService } from "@/services/media.service";
import { AuthStoreManager, useAuthStore } from "@/stores";
import type { ApiError, IUser } from "@/types";
import { uploadFileToS3WithPresignedUrl } from "@/utils/s3-upload.utils";
import { initialsOf } from "@/components/shell/kyra-sidebar";

// Settings → Profile (Figma 12:7582): photo, full name, work email (read-only), phone, time zone.
// Saves with a partial update, so the address stored on the profile is left as it is.

const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
const PHOTO_TYPES = ["image/png", "image/jpeg", "image/webp"];

type TProfileExtras = { phone?: string; timeZone?: string };

/** "Asha Rao Kumar" → first "Asha", last "Rao Kumar". */
export const splitName = (full: string) => {
  const words = full.trim().split(/\s+/).filter(Boolean);
  return { firstName: words[0] || "", lastName: words.slice(1).join(" ") };
};

const offsetOf = (zone: string) => {
  try {
    const part = new Intl.DateTimeFormat("en-US", { timeZone: zone, timeZoneName: "longOffset" })
      .formatToParts(new Date())
      .find((p) => p.type === "timeZoneName")?.value;
    return part === "GMT" ? "UTC+00:00" : (part || "").replace("GMT", "UTC");
  } catch {
    return "";
  }
};

export const deviceTimeZone = () => {
  try {
    return currentZoneName(Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC");
  } catch {
    return "UTC";
  }
};

// Browsers list some zones by their old names (ICU): show and save the current ones.
const RENAMED: Record<string, string> = {
  "Asia/Calcutta": "Asia/Kolkata",
  "Asia/Katmandu": "Asia/Kathmandu",
  "Asia/Saigon": "Asia/Ho_Chi_Minh",
  "Asia/Rangoon": "Asia/Yangon",
  "Europe/Kiev": "Europe/Kyiv",
  "America/Godthab": "America/Nuuk",
  "Atlantic/Faeroe": "Atlantic/Faroe",
  "Pacific/Truk": "Pacific/Chuuk",
  "Pacific/Ponape": "Pacific/Pohnpei",
  "Pacific/Enderbury": "Pacific/Kanton",
};
export const currentZoneName = (zone: string) => RENAMED[zone] ?? zone;

/** Every IANA zone the browser knows, "Asia/Kolkata · UTC+05:30". */
export const timeZoneOptions = (): TComboboxOption[] => {
  const supported = (Intl as unknown as { supportedValuesOf?: (key: string) => string[] }).supportedValuesOf?.("timeZone") ?? [deviceTimeZone(), "UTC"];
  const zones = Array.from(new Set([...supported, deviceTimeZone()].map(currentZoneName)));
  return zones.map((zone) => {
    const offset = offsetOf(zone);
    const old = Object.keys(RENAMED).find((key) => RENAMED[key] === zone);
    return { value: zone, label: zone.replace(/_/g, " "), hint: offset, keywords: [offset, zone.split("/").pop() || zone, ...(old ? [old] : [])] };
  });
};

export default function ProfileSettingsPage() {
  const user = useAuthStore((state) => state.user);
  const toast = useMemo(() => new ToastMessageService(), []);
  const extras = (user?.userProfile ?? {}) as IUser["userProfile"] & TProfileExtras;

  const savedName = [extras.firstName || user?.firstName, extras.lastName || user?.lastName].filter(Boolean).join(" ");
  const savedPhone = toE164(extras.phone || "") || "";
  const savedZone = extras.timeZone || "";
  const savedPhoto = extras.profilePicture || user?.profilePicture || "";

  const [name, setName] = useState(savedName);
  const [phone, setPhone] = useState(savedPhone);
  const [timeZone, setTimeZone] = useState(savedZone);
  const [photo, setPhoto] = useState(savedPhoto);
  const [errors, setErrors] = useState<{ name?: string; phone?: string; timeZone?: string }>({});
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  // The store fills in after a refresh: start from it once it is there.
  useEffect(() => {
    setName(savedName);
    setPhone(savedPhone);
    setTimeZone(savedZone);
    setPhoto(savedPhoto);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  const zones = useMemo(timeZoneOptions, []);
  const device = deviceTimeZone();
  const dirty = name.trim() !== savedName || phone !== savedPhone || timeZone !== savedZone || photo !== savedPhoto;

  const choosePhoto = async (file?: File) => {
    if (!file) return;
    if (!PHOTO_TYPES.includes(file.type)) return toast.error("Choose a PNG, JPG or WebP image.");
    if (file.size > MAX_PHOTO_BYTES) return toast.error("Choose an image under 5 MB.");
    setUploading(true);
    try {
      const response = await mediaService.getMediaUploadPresignedUrl({ fileName: file.name, mimeType: file.type, fileSize: file.size, type: "template" });
      const doc = response.data?.doc;
      if (!doc?.uploadUrl || !doc?.fileUrl) throw { message: "Couldn't start the upload." } as ApiError;
      await uploadFileToS3WithPresignedUrl(doc.uploadUrl, file, () => undefined);
      setPhoto(doc.fileUrl);
    } catch (error) {
      toast.apiError((error as ApiError)?.message || "Couldn't upload the photo. Try again.");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    const next: typeof errors = {};
    if (!name.trim()) next.name = "Enter your name.";
    else if (name.trim().length > 120) next.name = "Keep your name under 120 characters.";
    const phoneProblem = validatePhone(phone);
    if (phoneProblem) next.phone = phoneProblem;
    setErrors(next);
    if (Object.keys(next).length) return;

    const { firstName, lastName } = splitName(name);
    setSaving(true);
    try {
      const response = await userProfileService.updateUserProfile({ firstName, lastName, phone, timeZone, avatar: photo } as never);
      const doc = (response.data?.doc ?? {}) as Partial<IUser["userProfile"]> & TProfileExtras;
      if (user) {
        new AuthStoreManager().setUser({
          ...user,
          userProfile: { ...user.userProfile, ...{ firstName, lastName, phone: doc.phone ?? phone, timeZone, profilePicture: photo } },
        } as IUser);
      }
    } catch (error) {
      const err = error as ApiError & { status?: number };
      const message = err?.message || "Couldn't save your profile. Try again.";
      if (err?.code === "INVALID_PHONE") setErrors({ phone: message });
      else if (/time zone/i.test(message)) setErrors({ timeZone: message });
      else toast.apiError(message);
      return;
    } finally {
      setSaving(false);
    }
    toast.success("Profile saved.");
  };

  return (
    <form onSubmit={save} noValidate className="rounded-lg border border-gray-200 bg-white p-4 sm:p-5">
      <h2 className="text-lg font-semibold text-gray-900">Profile</h2>
      <p className="mt-1 text-xs text-gray-500">Update your name and contact details.</p>

      <div className="mt-5 flex items-center gap-3">
        {photo ? (
          <img src={photo} alt="" className="size-14 rounded-full object-cover" />
        ) : (
          <span className="grid size-14 place-items-center rounded-full bg-[var(--ky-brand-50)] text-base font-bold text-[var(--ky-brand-800)]">{initialsOf(name || user?.email)}</span>
        )}
        <input ref={fileRef} type="file" accept={PHOTO_TYPES.join(",")} className="sr-only" id="profile-photo" onChange={(event) => choosePhoto(event.target.files?.[0])} />
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          disabled={uploading}
          className="inline-flex h-10 items-center gap-2 rounded-[10px] border border-gray-300 bg-white px-3 text-sm font-medium text-gray-800 outline-none hover:bg-gray-50 focus-visible:ring-2 focus-visible:ring-[var(--ky-brand-300)] disabled:opacity-60"
        >
          {uploading && <Loader2 className="size-4 animate-spin" />}
          {uploading ? "Uploading…" : "Change photo"}
        </button>
        {photo && !uploading && (
          <button type="button" onClick={() => setPhoto("")} className="text-sm font-medium text-gray-500 hover:text-gray-800">
            Remove
          </button>
        )}
      </div>

      <div className="mt-6 grid max-w-[475px] gap-5">
        <div className="grid gap-1.5">
          <KyraFieldLabel htmlFor="profile-name" label="Full name" requirement="required" />
          <input
            id="profile-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            autoComplete="name"
            aria-required
            aria-invalid={!!errors.name || undefined}
            aria-describedby={errors.name ? "profile-name-error" : undefined}
            className={kyraInputClass}
          />
          {errors.name && <p id="profile-name-error" className="text-xs text-ky-danger">{errors.name}</p>}
        </div>

        <div className="grid gap-1.5">
          <KyraFieldLabel htmlFor="profile-email" label="Work email" />
          <input id="profile-email" value={user?.email || ""} readOnly aria-describedby="profile-email-hint" className={cn(kyraInputClass, "bg-gray-50 text-gray-500")} />
          <p id="profile-email-hint" className="text-xs text-gray-500">This is the email you sign in with.</p>
        </div>

        <KyraPhoneField id="profile-phone" label="Phone" requirement="optional" value={phone} onChange={(value) => setPhone(value)} error={errors.phone} />

        <div className="grid gap-1.5">
          <KyraFieldLabel htmlFor="profile-timezone" label="Time zone" />
          <KyraCombobox
            id="profile-timezone"
            options={zones}
            value={timeZone}
            onValueChange={setTimeZone}
            placeholder={`Same as this device (${device.replace(/_/g, " ")})`}
            searchPlaceholder="Search city or UTC offset"
            emptyText="No time zone matches."
            invalid={!!errors.timeZone}
          />
          {errors.timeZone ? (
            <p className="text-xs text-ky-danger">{errors.timeZone}</p>
          ) : (
            <p className="text-xs text-gray-500">Used for dates and times in reports and notifications.</p>
          )}
          {timeZone && (
            <button type="button" onClick={() => setTimeZone("")} className="w-fit text-xs font-medium text-[var(--ky-brand-700)] hover:underline">
              Use this device's time zone
            </button>
          )}
        </div>
      </div>

      <div className="mt-7 flex items-center gap-3">
        <button
          type="submit"
          disabled={saving || uploading || !dirty}
          className="inline-flex h-10 items-center gap-2 rounded-[10px] bg-[var(--ky-brand-solid)] px-4 text-sm font-medium text-[var(--ky-brand-on-solid)] outline-none hover:bg-[var(--ky-brand-solid-hover-light)] focus-visible:ring-2 focus-visible:ring-[var(--ky-brand-300)] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {saving && <Loader2 className="size-4 animate-spin" />}
          {saving ? "Saving…" : "Save changes"}
        </button>
        {dirty && !saving && <span className="text-xs text-gray-500">You have unsaved changes.</span>}
      </div>
    </form>
  );
}
