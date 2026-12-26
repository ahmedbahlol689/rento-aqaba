import "server-only";
import { createClient } from "@supabase/supabase-js";
import { serverConfig } from "@/lib/server-config";

export const PRIVATE_IDENTITY_BUCKET = process.env.SUPABASE_KYC_BUCKET || "rento-private-identity";

export function createSupabaseAdminClient() {
  if (!serverConfig.supabaseServiceRoleKey || !process.env.NEXT_PUBLIC_SUPABASE_URL) {
    throw new Error("إعداد مفتاح Supabase الخادمي غير مكتمل.");
  }
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, serverConfig.supabaseServiceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

export async function getPrivateIdentityStorage() {
  const client = createSupabaseAdminClient();
  const { data, error } = await client.storage.getBucket(PRIVATE_IDENTITY_BUCKET);
  if (error || !data || data.public) {
    throw new Error("حاوية مستندات الهوية غير موجودة أو غير خاصة.");
  }
  return client.storage.from(PRIVATE_IDENTITY_BUCKET);
}
