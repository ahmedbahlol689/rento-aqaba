import { NextResponse } from "next/server";
import { getAuthenticatedProfile } from "@/lib/auth-server";
import { prisma } from "@/lib/prisma";
import { getPrivateIdentityStorage, PRIVATE_IDENTITY_BUCKET } from "@/lib/supabase/admin";

const mimeToExt: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
export async function POST(request: Request, context: { params: Promise<{ bookingId: string }> }) {
  const profile = await getAuthenticatedProfile(request);
  if (!profile) return NextResponse.json({ error: "سجّل الدخول أولاً." }, { status: 401 });
  const { bookingId } = await context.params;
  let body: { kind?: string; attemptId?: string; contentType?: string };
  try { body = await request.json(); } catch { return NextResponse.json({ error: "الطلب غير صالح." }, { status: 400 }); }
  if (!["PICKUP", "RETURN"].includes(body.kind ?? "") || !/^[0-9a-f-]{36}$/i.test(body.attemptId ?? "") || !mimeToExt[body.contentType ?? ""]) {
    return NextResponse.json({ error: "نوع الصورة أو الطلب غير صالح." }, { status: 400 });
  }
  const booking = await prisma.booking.findUnique({ where: { id: bookingId }, include: { item: { select: { ownerId: true } } } });
  if (!booking || (booking.renterId !== profile.id && booking.item.ownerId !== profile.id)) return NextResponse.json({ error: "الحجز غير موجود." }, { status: 404 });
  if (!["PAID", "ACTIVE"].includes(booking.status)) return NextResponse.json({ error: "صور التسليم متاحة بعد الدفع." }, { status: 409 });
  const path = "handover/" + bookingId + "/" + profile.id + "/" + body.attemptId + "/" + body.kind!.toLowerCase() + "." + mimeToExt[body.contentType!];
  try {
    const storage = await getPrivateIdentityStorage();
    const { data, error } = await storage.createSignedUploadUrl(path, { upsert: false });
    if (error || !data) return NextResponse.json({ error: "تعذّر تجهيز الرفع الخاص." }, { status: 503 });
    return NextResponse.json({ path, token: data.token, bucket: PRIVATE_IDENTITY_BUCKET });
  } catch {
    return NextResponse.json({ error: "إعداد التخزين الخاص غير مكتمل." }, { status: 503 });
  }
}


