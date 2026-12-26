import { appConfig } from "@/lib/config";
/** Public unsigned Cloudinary upload for listing photos only. Never use for ID documents. */
export async function uploadListingImage(file: File): Promise<{ url: string; mock: boolean }> {
 const { cloudName, unsignedUploadPreset } = appConfig.cloudinary;
 if (!cloudName || !unsignedUploadPreset) return { url: URL.createObjectURL(file), mock: true };
 const body = new FormData(); body.append("file", file); body.append("upload_preset", unsignedUploadPreset);
 const response = await fetch("https://api.cloudinary.com/v1_1/" + cloudName + "/image/upload", { method: "POST", body });
 if (!response.ok) throw new Error("تعذّر رفع الصورة. حاول مرة أخرى.");
 const result = (await response.json()) as { secure_url: string };
 return { url: result.secure_url, mock: false };
}