import { NextResponse } from "next/server";
import { getAuthenticatedProfile } from "@/lib/auth-server";
import { prisma } from "@/lib/prisma";

export async function POST(request: Request, context: { params: Promise<{ bookingId: string }> }) {
  const profile = await getAuthenticatedProfile(request);
  if (!profile) return NextResponse.json({ error: "سجّل الدخول أولاً." }, { status: 401 });
  const { bookingId } = await context.params;
  let body: { action?: string; code?: string };
  try { body = await request.json(); } catch { return NextResponse.json({ error: "الطلب غير صالح." }, { status: 400 }); }
  if (body.action !== "confirm-pickup") return NextResponse.json({ error: "الإجراء غير صالح." }, { status: 400 });
  const booking = await prisma.booking.findUnique({ where: { id: bookingId }, include: { item: { select: { ownerId: true } }, handoverEvidence: { where: { type: "PICKUP" }, select: { id: true } } } });
  if (!booking || booking.item.ownerId !== profile.id) return NextResponse.json({ error: "الحجز غير موجود." }, { status: 404 });
  if (booking.status !== "PAID") return NextResponse.json({ error: "لا يمكن تسليم الغرض قبل تأكيد الدفع." }, { status: 409 });
  if (!booking.handoverCode || body.code !== booking.handoverCode) return NextResponse.json({ error: "رمز الاستلام غير صحيح." }, { status: 400 });
  const renterHasEvidence = booking.handoverEvidence.some((entry) => entry.uploadedById === booking.renterId);
  const ownerHasEvidence = booking.handoverEvidence.some((entry) => entry.uploadedById === booking.item.ownerId);
  if (!renterHasEvidence || !ownerHasEvidence) return NextResponse.json({ error: "يجب أن يرفع الطرفان صورة الاستلام قبل بدء الإيجار." }, { status: 400 });
  const updated = await prisma.booking.updateMany({ where: { id: bookingId, status: "PAID", handoverCode: body.code }, data: { status: "ACTIVE" } });
  if (!updated.count) return NextResponse.json({ error: "تغيّرت حالة الحجز. حدّث الصفحة." }, { status: 409 });
  return NextResponse.json({ status: "ACTIVE" });
}

