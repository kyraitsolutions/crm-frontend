import { zodResolver } from "@hookform/resolvers/zod";
import { CircleAlert, UserRound } from "lucide-react";
import { useEffect, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import type z from "zod";

import { KyraButton, KyraPhoneField, KyraSelectField, toE164 } from "@/components/kyra";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { sourceOptions } from "@/constants";
import { contactStatusOptions } from "@/constants/dropdown.constant";
import { cn } from "@/lib/utils";
import { ToastMessageService } from "@/services";
import { useAuthStore } from "@/stores";
import type { ApiError } from "@/types";

import { useContactStore } from "../store/contact.store";
import { ContactFormSchema, ContactSourcesSchema, type TCreateContact } from "../types/contact.type";

const INPUT =
  "h-10 w-full rounded-[10px] border border-[var(--ky-border-strong)] bg-[var(--ky-bg-surface)] px-3 text-sm text-[var(--ky-text)] outline-none placeholder:text-[var(--ky-text-secondary)] focus-visible:border-[var(--ky-brand-solid)] focus-visible:ring-[3px] focus-visible:ring-[var(--ky-ring)] aria-invalid:border-[var(--ky-danger)]";
const TAGS = [
  { value: "", label: "No tag" },
  { value: "hot", label: "Hot" },
  { value: "warm", label: "Warm" },
  { value: "cold", label: "Cold" },
];

const tagList = (tags?: string | string[] | null) => (Array.isArray(tags) ? tags : tags ? [tags] : []).map(String);
const isTemperature = (tag: string) => TAGS.some((t) => t.value && t.value === tag.toLowerCase());
/** The form's Tag field is Hot / Warm / Cold; any other tags (added on the contact page) are kept as they are. */
const firstTag = (tags?: string | string[] | null) => tagList(tags).find(isTemperature)?.toLowerCase() ?? "";
const otherTags = (tags?: string | string[] | null) => tagList(tags).filter((tag) => !isTemperature(tag));

/** Add or edit a contact. Opened from the Contacts list, the contact page and the top "+" menu. */
const ContactPopup = () => {
  const { open, setOpen, createContact, updateContact, editingContact } = useContactStore((state) => state);
  const { accountId } = useAuthStore((state) => state);
  const toastService = new ToastMessageService();
  const [submitError, setSubmitError] = useState<string | null>(null);
  const isEditing = Boolean(editingContact);

  const {
    register,
    control,
    handleSubmit,
    watch,
    reset,
    formState: { errors, isSubmitting, isValid },
  } = useForm<z.infer<typeof ContactFormSchema>>({
    resolver: zodResolver(ContactFormSchema),
    mode: "onChange",
    defaultValues: { accountId: accountId || "", name: "", email: "", phone: "", tags: "", source: "manual", status: "subscribed" },
  });

  const nameValue = watch("name") || "";
  const emailValue = watch("email");
  const phoneValue = watch("phone");

  useEffect(() => {
    if (!open) return;
    setSubmitError(null);
    const parsedSource = ContactSourcesSchema.safeParse(editingContact?.source);
    reset({
      accountId: String(accountId || editingContact?.accountId || ""),
      name: editingContact?.name || "",
      email: editingContact?.email || "",
      // Stored as "+919876543210"; older rows may be "9876543210" (India).
      phone: toE164(editingContact?.phone),
      tags: firstTag(editingContact?.tags as string[] | string | null),
      source: parsedSource.success ? parsedSource.data : "manual",
      status: editingContact?.status || "subscribed",
    });
  }, [open, editingContact, accountId, reset]);

  useEffect(() => {
    setSubmitError(null);
  }, [emailValue, phoneValue]);

  const onSubmit = async (data: z.infer<typeof ContactFormSchema>) => {
    setSubmitError(null);
    const payload: TCreateContact = {
      accountId: String(accountId || data.accountId || ""),
      name: data.name,
      email: String(data.email || "").trim() || undefined,
      phone: data.phone,
      status: data.status,
      source: data.source,
      tags: [...(data.tags ? [data.tags] : []), ...(isEditing ? otherTags(editingContact?.tags as string[] | string | null) : [])],
    };
    try {
      if (isEditing) {
        await updateContact(String(editingContact?.id || editingContact?._id || ""), payload);
        toastService.success("Contact updated");
      } else {
        await createContact(payload);
        toastService.success("Contact added");
      }
    } catch (error) {
      const err = error as ApiError;
      const message =
        err?.status === 409 || /already exists/i.test(err?.message || "")
          ? err.message || "A contact with this email or phone number already exists."
          : err?.message || (isEditing ? "Couldn't update the contact." : "Couldn't add the contact.");
      setSubmitError(message);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && setOpen(false)}>
      <DialogContent className="border-[var(--ky-border)] bg-[var(--ky-bg-surface)] text-[var(--ky-text)] sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <UserRound className="size-4 text-[var(--ky-text-secondary)]" aria-hidden /> {isEditing ? "Edit contact" : "Add contact"}
          </DialogTitle>
          <DialogDescription className="text-[var(--ky-text-secondary)]">Name and mobile number are required. An email lets you add them to email groups and campaigns.</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          {submitError && (
            <p role="alert" className="flex items-start gap-2 rounded-xl bg-[var(--ky-danger-bg)] px-4 py-3 text-sm text-[var(--ky-danger)]">
              <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden /> {submitError}
            </p>
          )}
          <div className="space-y-1.5">
            <label htmlFor="contact-name" className="flex justify-between text-sm font-medium">
              <span>
                Name <span className="text-[var(--ky-danger)]">*</span>
              </span>
              <span className="text-xs font-normal text-[var(--ky-text-secondary)]">{nameValue.length}/100</span>
            </label>
            <input id="contact-name" maxLength={100} placeholder="Ananya Rao" aria-invalid={!!errors.name} {...register("name")} className={INPUT} />
            {errors.name && <p className="text-xs text-[var(--ky-danger)]">{errors.name.message}</p>}
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="contact-phone" className="text-sm font-medium">
                Mobile number <span className="text-[var(--ky-danger)]">*</span>
              </label>
              <Controller
                control={control}
                name="phone"
                render={({ field, fieldState }) => (
                  <KyraPhoneField
                    id="contact-phone"
                    ariaLabel="Mobile number"
                    requirement="required"
                    placeholder="98765 43210"
                    value={field.value}
                    onChange={(value) => field.onChange(value)}
                    error={fieldState.error?.message}
                  />
                )}
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="contact-email" className="text-sm font-medium">
                Email
              </label>
              <input id="contact-email" type="email" placeholder="ananya@company.com" aria-invalid={!!errors.email} {...register("email")} className={INPUT} />
              {errors.email && <p className="text-xs text-[var(--ky-danger)]">{errors.email.message}</p>}
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <Controller control={control} name="source" render={({ field }) => <KyraSelectField id="contact-source" label="Source" options={sourceOptions} value={field.value} onValueChange={field.onChange} />} />
            <Controller control={control} name="status" render={({ field }) => <KyraSelectField id="contact-status" label="Status" options={[...contactStatusOptions, { label: "Bounced", value: "bounced" }]} value={field.value} onValueChange={field.onChange} />} />
            <Controller control={control} name="tags" render={({ field }) => <KyraSelectField id="contact-tag" label="Tag" options={TAGS} value={field.value ?? ""} onValueChange={field.onChange} />} />
          </div>
          <DialogFooter className={cn("pt-2")}>
            <KyraButton type="button" variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </KyraButton>
            <KyraButton type="submit" disabled={!isValid} loading={isSubmitting} loadingText={isEditing ? "Saving…" : "Adding…"}>
              {isEditing ? "Save changes" : "Add contact"}
            </KyraButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default ContactPopup;
