import { useCallback, useState } from "react";

import { mediaService } from "@/services/media.service";
import { uploadFileToS3WithPresignedUrl } from "@/utils/s3-upload.utils";

export const AVATAR_TYPES = ["image/png", "image/jpeg", "image/webp"];
const MAX_BYTES = 5 * 1024 * 1024; // backend image limit (media.constant.ts)

/** Presigned upload → returns the public URL, or an error message. */
export const useAvatarUpload = () => {
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);

  const upload = useCallback(async (file: File): Promise<{ url?: string; error?: string }> => {
    if (!AVATAR_TYPES.includes(file.type)) return { error: "Use a PNG, JPG or WebP image." };
    if (file.size > MAX_BYTES) return { error: "Choose an image under 5 MB." };

    try {
      setUploading(true);
      setProgress(0);
      const response = await mediaService.getMediaUploadPresignedUrl({
        fileName: file.name,
        mimeType: file.type,
        fileSize: file.size,
      });
      const doc = response.data?.doc;
      if (!doc?.uploadUrl || !doc?.fileUrl) return { error: "Couldn't upload the photo. Try again." };
      await uploadFileToS3WithPresignedUrl(doc.uploadUrl, file, setProgress, doc.contentType);
      return { url: doc.fileUrl as string };
    } catch {
      return { error: "Couldn't upload the photo. Try again." };
    } finally {
      setUploading(false);
    }
  }, []);

  return { upload, uploading, progress };
};
