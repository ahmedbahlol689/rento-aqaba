import "server-only";
/** Keep this server-only module out of Client Components and public bundles. */
export const serverConfig = {
 databaseUrl: process.env.DATABASE_URL ?? "",
 location: { provider: process.env.LOCATION_PROVIDER ?? "mock", apiKey: process.env.LOCATION_API_KEY ?? "" },
 supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY ?? "",
 kyc: { provider: process.env.KYC_PROVIDER ?? "mock", apiKey: process.env.KYC_API_KEY ?? "", webhookSecret: process.env.KYC_WEBHOOK_SECRET ?? "" },
 cloudinary: {
  cloudName: process.env.CLOUDINARY_CLOUD_NAME ?? "",
  apiKey: process.env.CLOUDINARY_API_KEY ?? "",
  apiSecret: process.env.CLOUDINARY_API_SECRET ?? "",
 },
 payments: { provider: process.env.PAYMENT_PROVIDER ?? "mock", apiKey: process.env.PAYMENT_API_KEY ?? "" },
 notifications: { provider: process.env.SMS_PROVIDER ?? "mock", apiKey: process.env.SMS_API_KEY ?? "" },
} as const;
export const isDatabaseConfigured = Boolean(serverConfig.databaseUrl);

