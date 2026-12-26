/** Public configuration only: safe to import from Client Components. */
export const appConfig = {
 appUrl: process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000",
 defaultCity: process.env.NEXT_PUBLIC_DEFAULT_CITY ?? "Aqaba",
 currency: process.env.NEXT_PUBLIC_DEFAULT_CURRENCY ?? "JOD",
 supabase: { url: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "", anonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "" },
 cloudinary: {
  cloudName: process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME ?? "",
  unsignedUploadPreset: process.env.NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET ?? "",
 },
} as const;
