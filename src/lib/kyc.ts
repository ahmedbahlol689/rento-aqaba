import "server-only";
import { serverConfig } from "@/lib/server-config";
export type IdentityDocumentType = "JORDAN_NATIONAL_ID" | "PASSPORT";
export type KycRequest = { userId: string; documentType: IdentityDocumentType; countryCode: string; returnUrl: string };
/** Provider seam only. A real vendor must support Jordanian IDs/passports, face match, liveness, and private results. */
export async function startKycSession(input: KycRequest) {
  if (input.countryCode !== "JO") throw new Error("يلزم أن يكون موقع المستخدم داخل الأردن لإكمال التحقق.");
  if (serverConfig.kyc.provider === "mock" || !serverConfig.kyc.apiKey) {
    return { mode: "mock" as const, status: "PENDING_REVIEW" as const, redirectUrl: null };
  }
  throw new Error("KYC vendor adapter is not configured.");
}