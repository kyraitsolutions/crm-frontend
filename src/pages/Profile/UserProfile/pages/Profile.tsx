"use client";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { KyraPhoneField, toE164 } from "@/components/kyra";
import { validatePhone } from "@/utils/phone.utils";
import { useAuthStore } from "@/stores";
import { getFirstWordOfSentence } from "@/utils/typography.utils";
import { Camera, Locate, Pencil } from "lucide-react";
import { useEffect, useState } from "react";
// import TwoFactorAuth from "../components/TwoFactorAuth";
// import ChangePassword from "../components/ChangePassword";
import { userProfileService } from "../service/userprofile.service";
import { ToastMessageService } from "@/services";
import { validateFile } from "@/utils/media.utils";
import { uploadFileToS3WithPresignedUrl } from "@/utils/s3-upload.utils";
import type { ApiError } from "@/types";
import { mediaService } from "@/services/media.service";
import ImageViewer from "../components/ImageViewer";

// ---- Types ----
type ProfileState = {
  firstName: string;
  lastName: string;
  phone: string;
  city: string;
  state: string;
  country: string;
  pincode: string;
  addressLine1: string;
  addressLine2: string;
  fullName: string;
  accountType: string;
  accountName: string;
  avatar: string | null;
  emails: string[];
  supportEmail: string;
};

export default function ProfilePage() {
  const { user } = useAuthStore((state) => state);

  console.log("user", user);

  const [loading, setLoading] = useState(false);

  const [editMode, setEditMode] = useState(false);

  const [profile, setProfile] = useState<ProfileState>({
    firstName: "",
    lastName: "",
    phone: "",
    city: "",
    state: "",
    country: "",
    pincode: "",
    addressLine1: "",
    addressLine2: "",



    fullName: "",
    accountType: "",
    accountName: "",
    avatar: null,
    emails: [],
    supportEmail: "",
  });

  const toastService = new ToastMessageService();
  const [open, setOpen] = useState(false);
  const [previewUrl, setPreviewUrl] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  const [uploadingProgress, setUploadProgress] = useState(0);
  console.log(isUploading, uploadingProgress)

  const handleSelectFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!validateFile(file)) {
      toastService.error(`Maximum file size is 10mb.`);
      return
    };
    setPreviewUrl(URL.createObjectURL(file));

    setIsUploading(true);
    setUploadProgress(0);

    try {
      const uploadPayload = {
        fileName: file.name,
        mimeType: file.type,
        fileSize: file.size,
        type: "template",
      };

      // 🔹 get signed url
      const response = await mediaService.getMediaUploadPresignedUrl(uploadPayload);

      const doc = response.data?.doc;
      console.log(doc)

      if (response.status === 200 || response.status === 201) {
        // 🔹 upload to s3
        await uploadFileToS3WithPresignedUrl(
          doc.uploadUrl,
          file,
          (progress: any) => {
            setUploadProgress(progress);
          },
        );
      }
      setProfile((prev) => ({ ...prev, avatar: doc?.fileUrl as string }));
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    } catch (error) {
      const err = error as ApiError;
      if (err) {
        toastService.apiError(err.message || "Failed to upload file");
      }
    } finally {
      setIsUploading(false);
    }
  };

  const [phoneError, setPhoneError] = useState<string>();

  const handleSave = async () => {
    // Shared phone rules (optional field); the backend checks again.
    const phoneProblem = validatePhone(profile.phone);
    setPhoneError(phoneProblem);
    if (phoneProblem) {
      toastService.error(phoneProblem);
      return;
    }
    // const payload = {
    //   accountName: profile.accountName,
    //   emails: profile.emails,
    //   supportEmail: profile.supportEmail,
    //   phone: profile.phone,
    //   avatar: profile.avatar,
    // };
    // `phone` is on the profile document but not in the auth store type.
    const storedPhone = (user?.userProfile as { phone?: string } | undefined)?.phone || "";
    const payload = {
      ...profile,
      // A stored number the field couldn't read stays as it was unless one is typed.
      phone: profile.phone || (toE164(storedPhone) ? "" : storedPhone),
    };

    setLoading(true);

    try {
      const response = await userProfileService.updateUserProfile(payload as any);
      console.log(response)

    } catch (error) {
      console.log("Error saving profile", error)
    } finally {
      setLoading(false);
      setEditMode(false);
    }

    // console.log("SAVE", payload);
  };

  // ---- Map API (SINGLE STATE SET) ----
  const mapData = (data: any) => {
    setProfile({
      firstName: data?.userProfile?.firstName || "",
      lastName: data?.userProfile?.lastName || "",
      phone: toE164(data?.userProfile?.phone),
      city: data?.userProfile?.address?.city || "",
      state: data?.userProfile?.address?.state || "",
      country: data?.userProfile?.address?.country || "",
      pincode: data?.userProfile?.address?.pincode || "",
      addressLine1: data?.userProfile?.address?.addressLine1 || "",
      addressLine2: data?.userProfile?.address?.addressLine2 || "",
      fullName:
        `${data?.userProfile?.firstName || ""} ${data?.userProfile?.lastName || ""}`.trim(),

      accountType: data?.userProfile?.accountType || "",
      accountName: data?.organization?.name || "",
      // phone: data?.userProfile?.phone || "",
      avatar: data?.userProfile?.profilePicture || null,
      emails: user?.email ? [user.email] : [],
      supportEmail: data?.supportEmail || "",
    });
  };

  useEffect(() => {
    mapData(user);
  }, []);

  // const is_admin = isAdmin(user?.roleId);

  return (
    <div className="h-[calc(100vh-114px)] overflow-y-scroll hide-scrollbar bg-gray-50">
      <div className="p-6 mx-auto max-w-4xl space-y-6 ">
        {/* HEADER */}
        <div className="relative bg-slate-900 p-6 rounded-2xl flex items-center justify-between overflow-hidden">
          {/* <div className="absolute -right-14 -top-14 size-96 rounded-full bg-emerald-500/10 blur-3xl pointer-events-none" /> */}

          {/* Particles */}
          <div className="absolute left-100 top-14 size-1.5 rounded-full bg-cyan-400 shadow-[0_0_12px_2px_rgba(34,211,238,0.9)]" />
          <div className="absolute left-120 top-22 size-1 rounded-full bg-violet-500 shadow-[0_0_10px_2px_rgba(168,85,247,0.9)]" />
          <div className="absolute left-70 top-6 size-1 rounded-full bg-violet-500 shadow-[0_0_10px_2px_rgba(168,85,247,0.9)]" />
          <div className="absolute left-130 bottom-12 size-2 rounded-full bg-emerald-400 shadow-[0_0_14px_3px_rgba(74,222,128,0.8)]" />
          <div className="absolute right-60 top-10 size-1 rounded-full bg-blue-400 shadow-[0_0_10px_2px_rgba(96,165,250,0.9)]" />
          <div className="absolute right-56 bottom-14 size-1.5 rounded-full bg-cyan-400 shadow-[0_0_12px_2px_rgba(34,211,238,0.9)]" />
          <div className="absolute left-44 bottom-4 size-1 rounded-full bg-pink-400 shadow-[0_0_8px_2px_rgba(244,114,182,0.8)]" />

          <div className="flex items-center gap-4">
            <div className="relative">
              <Avatar onClick={() => setOpen(true)} className="w-16 h-16">
                {profile.avatar && (
                  <AvatarImage className="object-cover" src={profile.avatar} />
                )}
                <AvatarFallback>
                  {getFirstWordOfSentence(profile.fullName) || "A"}
                </AvatarFallback>
              </Avatar>

              {editMode && (
                <label className="absolute bottom-0 right-0 bg-black text-white p-1 rounded-full cursor-pointer">
                  <Camera size={14} />
                  <input
                    type="file"
                    className="hidden"
                    onChange={handleSelectFile}
                  />
                </label>
              )}
            </div>

            <div>
              <h2 className="text-lg font-semibold text-white capitalize" >{profile?.firstName}</h2>
              <p className="text-sm text-white">
                {profile.emails[0] || "No email"}
              </p>
            </div>
          </div>

          <Button
            className="bg-primary hover:bg-primary hover:text-white text-white rounded px-5!"
            variant="outline"
            onClick={() => setEditMode(!editMode)}
          >
            <Pencil size={5} className="" />
            {editMode ? "Cancel" : "Edit"}
          </Button>
        </div>

        {/* FORM */}
        <div className="bg-white rounded-2xl p-6 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <Label className="text-sm text-gray-500">First Name</Label>

              <Input
                className="input-field"
                value={profile.firstName}
                disabled={!editMode}
                onChange={(e) =>
                  setProfile((p) => ({ ...p, firstName: e.target.value }))
                }
              />
            </div>

            <div className="space-y-2">
              <Label className="text-sm text-gray-500">Last Name</Label>
              <Input
                className="input-field"
                value={profile.lastName}
                disabled={!editMode}
                onChange={(e) =>
                  setProfile((p) => ({ ...p, lastName: e.target.value }))
                }
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="profile-phone" className="text-sm text-gray-500">Phone</Label>
              <KyraPhoneField
                id="profile-phone"
                ariaLabel="Phone"
                value={profile.phone}
                disabled={!editMode}
                placeholder="98765 43210"
                onChange={(phone) => {
                  setProfile((p) => ({ ...p, phone }));
                  setPhoneError(undefined);
                }}
                error={phoneError}
                inputClassName="h-9 disabled:opacity-100 disabled:bg-gray-100 disabled:border-foreground/40 disabled:rounded-2xl"
                triggerClassName="h-9 disabled:opacity-100 disabled:bg-gray-100 disabled:border-foreground/40 disabled:rounded-2xl"
              />
            </div>

            <div className="space-y-2">
              <Label className="text-sm text-gray-500">City</Label>
              <div className="relative">
                <Locate className="absolute left-2 top-2.5 h-4 w-4 text-gray-400" />
                <Input
                  className="input-field pl-8"
                  value={profile?.city}
                  disabled={!editMode}
                  placeholder="Delhi"
                  onChange={(e) =>
                    setProfile((p) => ({ ...p, city: e.target.value }))
                  }
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label className="text-sm text-gray-500">State</Label>
              <div className="relative">
                <Locate className="absolute left-2 top-2.5 h-4 w-4 text-gray-400" />
                <Input
                  className="input-field pl-8"
                  value={profile?.state}
                  disabled={!editMode}
                  placeholder="Delhi"
                  onChange={(e) =>
                    setProfile((p) => ({ ...p, state: e.target.value }))
                  }
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label className="text-sm text-gray-500">Country</Label>
              <div className="relative">
                <Locate className="absolute left-2 top-2.5 h-4 w-4 text-gray-400" />
                <Input
                  className="input-field pl-8"
                  value={profile?.country}
                  disabled={!editMode}
                  placeholder="India"
                  onChange={(e) =>
                    setProfile((p) => ({ ...p, country: e.target.value }))
                  }
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label className="text-sm text-gray-500">Pincode</Label>
              <div className="relative">
                <Locate className="absolute left-2 top-2.5 h-4 w-4 text-gray-400" />
                <Input
                  className="input-field pl-8"
                  value={profile?.pincode}
                  disabled={!editMode}
                  placeholder="2323241"
                  onChange={(e) =>
                    setProfile((p) => ({ ...p, pincode: e.target.value }))
                  }
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label className="text-sm text-gray-500">Address Line</Label>
              <div className="relative">
                <Locate className="absolute left-2 top-2.5 h-4 w-4 text-gray-400" />
                <Input
                  className="input-field pl-8"
                  value={profile?.addressLine1}
                  disabled={!editMode}
                  placeholder="674, near pg"
                  onChange={(e) =>
                    setProfile((p) => ({ ...p, addressLine1: e.target.value }))
                  }
                />
              </div>
            </div>

            {/* <div className="space-y-2">
              <Label className="text-xs text-gray-400">Email</Label>

              <div className="relative">
                <Mail className="absolute left-2 top-3 h-4 w-4 text-gray-400" />
                <Input
                  className="border-0 border shadow-none rounded-none focus-visible:ring-0 disabled:border disabled:bg-gray-100 disabled:border-foreground/40 disabled:rounded-2xl px-8"
                  value={profile.emails[0]}
                  disabled={!editMode}
                  onChange={(e) => {
                    // const updated = [...profile.emails];
                    // updated[index] = e.target.value;
                    // setProfile((p) => ({ ...p, emails: updated }));
                  }}
                />
              </div>
            </div> */}
          </div>

          {/* EMAILS */}
          <div className="space-y-8">
            {/* <h3 className="font-medium mb-4">Email Addresses</h3> */}

            <div className="items-center gap-6">
              {/* {profile.emails.map((email, index) => (
              <div key={index} className="space-y-2">
                <Label className="text-xs text-gray-400">
                  {index === 0 ? "Primary Email" : "Secondary Email"}
                </Label>

                <div className="relative">
                  <Mail className="absolute left-2 top-3 h-4 w-4 text-gray-400" />
                  <Input
                    className="border-0 border shadow-none rounded-none focus-visible:ring-0 disabled:border disabled:bg-gray-100 disabled:border-foreground/40 disabled:rounded-2xl px-8"
                    value={email}
                    disabled={!editMode}
                    onChange={(e) => {
                      const updated = [...profile.emails];
                      updated[index] = e.target.value;
                      setProfile((p) => ({ ...p, emails: updated }));
                    }}
                  />
                </div>
              </div>
            ))} */}

              {/* {profile?.emails?.length === 1 && (
              <div className="space-y-2">
                <Label className="text-xs text-gray-400">
                  Secondary Email ( Optional )
                </Label>

                <div className="relative">
                  <Mail className="absolute left-2 top-3 h-4 w-4 text-gray-400" />
                  <Input
                    className="border-0 border shadow-none rounded-none focus-visible:ring-0 disabled:border disabled:bg-gray-100 disabled:border-foreground/40 disabled:rounded-2xl px-8"
                    placeholder="Secondary Email"
                    value={profile.emails[1]}
                    disabled={!editMode}
                    onChange={(e) => {
                      const updated = [...profile.emails];
                      updated[1] = e.target.value;
                      setProfile((p) => ({ ...p, emails: updated }));
                    }}
                  />
                </div>
              </div>
            )} */}
            </div>

            {/* SUPPORT EMAIL */}
            {/* <div className="space-y-2">
            <Label className="text-xs text-gray-400">Support Email</Label>

            <div className="relative">
              <Mail className="absolute left-2 top-3 h-4 w-4 text-gray-400" />

              <Input
                className="border-0 border shadow-none rounded-none focus-visible:ring-0 disabled:border disabled:bg-gray-100 disabled:border-foreground/40 disabled:rounded-2xl px-8"
                placeholder="support@email.com"
                value={profile.supportEmail}
                disabled={!editMode}
                onChange={(e) =>
                  setProfile((p) => ({
                    ...p,
                    supportEmail: e.target.value,
                  }))
                }
              />
            </div>
          </div> */}
          </div>

          {editMode && (
            <div className="flex justify-end pt-4">
              <Button onClick={handleSave} disabled={loading} className="rounded-xl py-1.5! px-3">
                Save Changes
              </Button>
            </div>
          )}
        </div>

        {/* <div className="flex gap-6 justify-between w-full rounded-2xl bg-white p-6">
          <ChangePassword />
          <TwoFactorAuth />
        </div> */}
      </div>
      {open && <ImageViewer url={profile.avatar || ""} setOpen={setOpen} />}
    </div>
  );
}

// import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
// import { Button } from "@/components/ui/button";
// import { Input } from "@/components/ui/input";
// import { Label } from "@/components/ui/label";
// import { AccountService } from "@/services/account.service";
// import { useAuthStore } from "@/stores";
// import { Camera, Mail, Pencil, Phone } from "lucide-react";
// import { useEffect, useState } from "react";
// import { useParams } from "react-router-dom";

// // ---- Types ----
// type EmailSet = {
//   primary: string;
//   secondary: string;
//   support: string;
// };

// export default function ProfilePage() {
//   const params = useParams();
//   const { user } = useAuthStore((state) => state);

//   const accountService = new AccountService();

//   const [loading, setLoading] = useState(false);
//   const [editMode, setEditMode] = useState(false);

//   const [avatar, setAvatar] = useState<string | null>(null);
//   const [name, setName] = useState("");
//   const [nickName, setNickName] = useState("");
//   const [phone, setPhone] = useState("");

//   const [emails, setEmails] = useState<EmailSet>({
//     primary: "",
//     secondary: "",
//     support: "",
//   });

//   // ---- Avatar Upload ----
//   const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
//     const file = e.target.files?.[0];
//     if (!file) return;
//     const reader = new FileReader();
//     reader.onloadend = () => setAvatar(reader.result as string);
//     reader.readAsDataURL(file);
//   };

//   // ---- Map API ----
//   const mapData = (data: any) => {
//     setName(data?.accountName || "");

//     let primary = "";
//     if (Array.isArray(data.email)) {
//       primary = data.email[0] || "";
//     } else {
//       primary = data.email || "";
//     }

//     setEmails({
//       primary,
//       secondary: data.secondaryEmail || "",
//       support: data.supportEmail || "",
//     });

//     setPhone(data?.phone || "");
//   };

//   const fetchProfile = async () => {
//     try {
//       setLoading(true);
//       const res = await accountService.getAccountById(params?.accountId || "");
//       mapData(res?.data);
//     } catch (err) {
//       console.error(err);
//     } finally {
//       setLoading(false);
//     }
//   };

//   useEffect(() => {
//     if (params?.accountId && params?.account_type === "account") {
//       fetchProfile();
//     }
//   }, []);

//   const handleSave = () => {
//     const payload = {
//       accountName: name,
//       emails: [emails.primary, emails.secondary, emails.support].filter(
//         Boolean,
//       ),
//       phone,
//       avatar,
//     };

//     console.log("SAVE", payload);
//     setEditMode(false);
//   };

//   return (
//     <div className="p-6 mx-auto space-y-6">
//       {/* HEADER */}
//       <div className="bg-gradient-to-r from-blue-100 to-yellow-100 p-6 rounded-2xl flex items-center justify-between">
//         <div className="flex items-center gap-4">
//           <div className="relative">
//             <Avatar className="w-16 h-16">
//               {avatar && <AvatarImage src={avatar} />}
//               <AvatarFallback>{name?.charAt(0) || "A"}</AvatarFallback>
//             </Avatar>

//             {editMode && (
//               <label className="absolute bottom-0 right-0 bg-black text-white p-1 rounded-full cursor-pointer">
//                 <Camera size={14} />
//                 <input
//                   type="file"
//                   className="hidden"
//                   onChange={handleImageChange}
//                 />
//               </label>
//             )}
//           </div>

//           <div>
//             <h2 className="text-lg font-semibold">{name || "Account"}</h2>
//             <p className="text-sm text-gray-600">
//               {emails.primary || "No email"}
//             </p>
//           </div>
//         </div>

//         <Button variant="outline" onClick={() => setEditMode(!editMode)}>
//           <Pencil size={16} className="mr-2" />
//           {editMode ? "Cancel" : "Edit"}
//         </Button>
//       </div>

//       {/* FORM */}
//       <div className="bg-white rounded-2xl shadow p-6 space-y-6">
//         {/* GRID */}
//         <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
//           <div className="space-y-2">
//             <Label className="text-sm text-gray-500">Full Name</Label>
//             <Input
//               className="border-0 border-b rounded-none focus-visible:ring-0"
//               value={name}
//               disabled={!editMode}
//               onChange={(e) => setName(e.target.value)}
//             />
//           </div>

//           <div className="space-y-2">
//             <Label className="text-sm text-gray-500">Nick Name</Label>
//             <Input
//               className="border-0 border-b rounded-none focus-visible:ring-0"
//               value={nickName}
//               disabled={!editMode}
//               onChange={(e) => setNickName(e.target.value)}
//             />
//           </div>

//           <div className="space-y-2">
//             <Label className="text-sm text-gray-500">Phone</Label>
//             <div className="relative">
//               <Phone className="absolute left-0 top-3 h-4 w-4 text-gray-400" />
//               <Input
//                 className="pl-6 border-0 border-b rounded-none focus-visible:ring-0"
//                 value={phone}
//                 disabled={!editMode}
//                 onChange={(e) => setPhone(e.target.value)}
//               />
//             </div>
//           </div>
//         </div>

//         {/* EMAIL SECTION */}
//         <div className="space-y-4">
//           <h3 className="font-medium">Email Addresses</h3>

//           <div className="space-y-3">
//             <div className="grid grid-cols-2 gap-4">
//               <div className="space-y-1">
//                 <Label className="text-xs text-gray-400">Primary Email</Label>
//                 <div className="relative">
//                   <Mail className="absolute left-0 top-3 h-4 w-4 text-gray-400" />
//                   <Input
//                     className="pl-6 border-0 border-b rounded-none focus-visible:ring-0"
//                     value={emails.primary}
//                     disabled={!editMode}
//                     onChange={(e) =>
//                       setEmails((p) => ({ ...p, primary: e.target.value }))
//                     }
//                   />
//                 </div>
//               </div>

//               <div className="space-y-1">
//                 <Label className="text-xs text-gray-400">Secondary Email</Label>
//                 <Input
//                   className="border-0 border-b rounded-none focus-visible:ring-0"
//                   value={emails.secondary}
//                   disabled={!editMode}
//                   onChange={(e) =>
//                     setEmails((p) => ({ ...p, secondary: e.target.value }))
//                   }
//                 />
//               </div>
//             </div>

//             <div className="space-y-1">
//               <Label className="text-xs text-gray-400">Support Email</Label>
//               <Input
//                 className="border-0 border-b rounded-none focus-visible:ring-0"
//                 value={emails.support}
//                 disabled={!editMode}
//                 onChange={(e) =>
//                   setEmails((p) => ({ ...p, support: e.target.value }))
//                 }
//               />
//             </div>
//           </div>
//         </div>

//         {editMode && (
//           <div className="flex justify-end pt-4">
//             <Button onClick={handleSave} disabled={loading}>
//               Save Changes
//             </Button>
//           </div>
//         )}
//       </div>
//     </div>
//   );
// }
