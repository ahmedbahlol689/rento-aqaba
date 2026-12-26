import { NextResponse } from "next/server";
import { getAuthenticatedProfile } from "@/lib/auth-server";
import { getPrivateIdentityStorage, PRIVATE_IDENTITY_BUCKET } from "@/lib/supabase/admin";

const kinds = new Set(["front", "back", "selfie"]);
const extensionsByType: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export async function POST(request: Request) {
  const profile = await getAuthenticatedProfile(request);
  if (!profile) return NextResponse.json({ error: "سجّل الدخول وأكّد بيانات التواصل أولاً." }, { status: 401 });
  if (profile.isVerified) return NextResponse.json({ error: "حسابك موثّق بالفعل." }, { status: 409 });

  let body: { kind?: string; attemptId?: string; contentType?: string };
  try { body = await request.json(); } catch { return NextResponse.json({ error: "الطلب غير صالح." }, { status: 400 }); }
  const attemptId = body.attemptId ?? "";
  const contentType = body.contentType ?? "";
  if (!kinds.has(body.kind ?? "") || !/^[0-9a-f-]{36}$/i.test(attemptId) || !extensionsByType[contentType]) {
    return NextResponse.json({ error: "نوع الملف أو الطلب غير مدعوم." }, { status: 400 });
  }

  try {
    const objectPath = profile.id + "/" + attemptId + "/" + body.kind + "." + extensionsByType[contentType];
    const storage = await getPrivateIdentityStorage();
    const { data, error } = await storage.createSignedUploadUrl(objectPath, { upsert: false });
    if (error || !data) {
      return NextResponse.json({ error: "تعذّر تجهيز الرفع. أنشئ حاوية التخزين الخاصة rento-private-identity في Supabase." }, { status: 503 });
    }
    return NextResponse.json({ path: objectPath, token: data.token, bucket: PRIVATE_IDENTITY_BUCKET, contentType });
  } catch {
    return NextResponse.json({ error: "إعداد التخزين الخاص بمستندات الهوية غير مكتمل." }, { status: 503 });
  }
}


