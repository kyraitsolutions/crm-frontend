import { sourceOptions } from "@/constants";
import { X, ChevronDown, CircleAlert } from "lucide-react";
import { useContactStore } from "../store/contact.store";
import {
    ContactFormSchema,
    ContactSourcesSchema,
    type TCreateContact,
} from "../types/contact.type";
import { Controller, useForm } from "react-hook-form";
import { KyraPhoneField, toE164 } from "@/components/kyra";
import { zodResolver } from "@hookform/resolvers/zod";
import type z from "zod";
import { useAuthStore } from "@/stores";
import { useEffect, useState } from "react";
import { ToastMessageService } from "@/services";
import type { ApiError } from "@/types";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

const firstTag = (tags?: string | string[] | null) => {
    if (Array.isArray(tags)) return tags[0] || "";
    return tags || "";
};

const ContactPopup = () => {
    const {
        open,
        setOpen,
        createContact,
        updateContact,
        editingContact,
    } = useContactStore((state) => state);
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
        formState: {
            errors,
            isSubmitting,
            isValid,
        },
    } = useForm<z.infer<typeof ContactFormSchema>>({
        resolver: zodResolver(
            ContactFormSchema
        ),
        mode: "onChange",
        defaultValues: {
            accountId: accountId || "",
            name: "",
            email: "",
            phone: "",
            tags: "",
            source: "manual",
            status: "subscribed",
        },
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
            tags: data.tags ? [data.tags] : [],
        };
        try {
            if (isEditing) {
                const contactId = String(editingContact?.id || editingContact?._id || "");
                await updateContact(contactId, payload);
                toastService.success("Contact updated successfully");
            } else {
                await createContact(payload);
                toastService.success("Contact added successfully");
            }
        } catch (error) {
            const err = error as ApiError;
            const message =
                err?.status === 409 || /already exists/i.test(err?.message || "")
                    ? err.message ||
                      "A contact with this email or phone number already exists."
                    : err?.message || (isEditing ? "Failed to update contact" : "Failed to add contact");
            setSubmitError(message);
            toastService.error(message);
        }
    };

    if (!open) return null;


    return (
        <div
            onClick={() =>
                setOpen(false)
            }
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-[2px]"
        >
            <div
                onClick={(e) =>
                    e.stopPropagation()
                }
                className="relative w-full max-w-3xl rounded-2xl bg-white shadow-2xl p-8"
            >
                <div className="flex items-center justify-between mb-6">
                    <h2 className="text-2xl font-medium text-gray-800">
                        {isEditing ? "Edit Contact" : "Create Contact"}
                    </h2>

                    <button
                        type="button"
                        onClick={() =>
                            setOpen(false)
                        }
                        className="text-gray-500 hover:text-gray-700 transition"
                    >
                        <X size={28} />
                    </button>
                </div>

                <form
                    onSubmit={handleSubmit(onSubmit)}
                >
                    {submitError && (
                        <Alert variant="destructive" className="mb-6">
                            <CircleAlert />
                            <AlertTitle>
                                {/already exists/i.test(submitError)
                                    ? "Contact already exists"
                                    : isEditing
                                      ? "Could not update contact"
                                      : "Could not add contact"}
                            </AlertTitle>
                            <AlertDescription>{submitError}</AlertDescription>
                        </Alert>
                    )}
                    <div className="grid grid-cols-[200px_1fr] gap-y-4">
                        {/* Name */}
                        <label className="text-gray-700 font-medium">
                            Name{" "}
                            <span className="text-red-500">
                                *
                            </span>
                        </label>

                        <div>
                            <input
                                type="text"
                                required
                                placeholder="User Name"
                                maxLength={100}
                                {...register("name")}
                                className="w-full h-14 rounded-lg border border-gray-200 bg-gray-100 px-4 outline-none"
                            />

                            <div className="flex justify-between mt-2">
                                {errors.name ? (
                                    <p className="text-sm text-red-500">
                                        {
                                            errors.name
                                                .message
                                        }
                                    </p>
                                ) : (
                                    <div />
                                )}

                                <p className="text-sm text-gray-500">
                                    {
                                        nameValue.length
                                    }
                                    /100 characters
                                </p>
                            </div>
                        </div>

                        {/* Phone */}
                        <label htmlFor="contact-phone" className="text-gray-700 font-medium">
                            Mobile Number{" "}
                            <span className="text-red-500">
                                *
                            </span>
                        </label>

                        <Controller
                            control={control}
                            name="phone"
                            render={({ field, fieldState }) => (
                                <KyraPhoneField
                                    id="contact-phone"
                                    ariaLabel="Mobile number"
                                    requirement="required"
                                    placeholder="WhatsApp number"
                                    value={field.value}
                                    onChange={(value) => field.onChange(value)}
                                    error={fieldState.error?.message}
                                    inputClassName="h-14 rounded-lg border-gray-200 bg-gray-100 px-4"
                                    triggerClassName="h-14 w-28 rounded-lg border-gray-200 bg-gray-100 px-3"
                                />
                            )}
                        />

                        {/* Email */}
                        <label className="text-gray-700 font-medium">
                            Email
                        </label>

                        <div>
                            <input
                                type="email"
                                {...register(
                                    "email"
                                )}
                                placeholder="Enter email"
                                className="h-14 w-full rounded-lg border border-gray-200 bg-gray-100 px-4 outline-none"
                            />

                            {errors.email && (
                                <p className="mt-2 text-sm text-red-500">
                                    {
                                        errors.email
                                            .message
                                    }
                                </p>
                            )}
                        </div>

                        {/* Tags */}
                        <label className="text-gray-700 font-medium">
                            Tags
                        </label>

                        <div className="relative">
                            <select
                                {...register(
                                    "tags"
                                )}
                                className="w-full h-14 rounded-lg border border-gray-200 bg-gray-100 px-4 appearance-none outline-none"
                            >
                                <option value="">
                                    Select Tags
                                </option>
                                <option value="hot">
                                    Hot
                                </option>
                                <option value="warm">
                                    Warm
                                </option>
                                <option value="cold">
                                    Cold
                                </option>
                            </select>

                            <ChevronDown
                                className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-500"
                                size={18}
                            />
                        </div>

                        {/* Source */}
                        <label className="text-gray-700 font-medium">
                            Source
                        </label>

                        <div className="relative">
                            <select
                                {...register(
                                    "source"
                                )}
                                required
                                className="w-full h-14 rounded-lg border border-gray-200 bg-gray-100 px-4 appearance-none outline-none"
                            >
                                <option value="">
                                    Select Source
                                </option>

                                {sourceOptions.map((option) => (
                                    <option
                                        key={
                                            option.value
                                        }
                                        value={
                                            option.value
                                        }
                                    >
                                        {
                                            option.label
                                        }
                                    </option>
                                )
                                )}
                            </select>

                            <ChevronDown
                                className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-500"
                                size={18}
                            />
                        </div>
                    </div>

                    {/* Footer */}
                    <div className="flex justify-end mt-6">
                        <button
                            type="submit"
                            disabled={
                                !isValid ||
                                isSubmitting
                            }
                            className={`${!isValid || isSubmitting ? "border border-gray-300 bg-gray-300 text-gray-500" : "border border-primary bg-primary hover:bg-primary/90 text-white"}  text-sm px-3 py-1.5 rounded font-medium transition`}>
                            {isSubmitting
                                ? isEditing
                                    ? "Saving..."
                                    : "Adding..."
                                : isEditing
                                  ? "Save Changes"
                                  : "Add Contact"}
                        </button>

                    </div>
                </form>
            </div>
        </div>
    );
};

export default ContactPopup;
