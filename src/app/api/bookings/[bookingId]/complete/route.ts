import { NextResponse } from "next/server";
import { getAuthenticatedProfile } from "@/lib/auth-server";
import { prisma } from "@/lib/prisma";

export async function POST(request: Request, context: { params: Promise<{ bookingId: string }> }) {
  const profile = await getAuthenticatedProfile(request);
  if (!profile) return NextResponse.json({ error: "سجّل الدخول أولاً." }, { status: 401 });
  const { bookingId } = await context.params;
  const booking = await prisma.booking.findUnique({ where: { id: bookingId }, include: { item: { select: { ownerId: true } }, handoverEvidence: { where: { type: "RETURN" }, select: { uploadedById: true } } } });
  if (!booking || (booking.renterId !== profile.id && booking.item.ownerId !== profile.id)) return NextResponse.json({ error: "الحجز غير موجود." }, { status: 404 });
  if (booking.status !== "ACTIVE") return NextResponse.json({ error: "الحجز ليس نشطاً." }, { status: 409 });
  const renterConfirmed = booking.handoverEvidence.some((entry) => entry.uploadedById === booking.renterId);
  const lenderConfirmed = booking.handoverEvidence.some((entry) => entry.uploadedById === booking.item.ownerId);
  if (!renterConfirmed || !lenderConfirmed) return NextResponse.json({ error: "يجب أن يوثق المستأجر والمالك إعادة الغرض قبل إكمال الحجز." }, { status: 400 });
  const updated = await prisma.booking.updateMany({ where: { id: bookingId, status: "ACTIVE" }, data: { status: "COMPLETED" } });
  if (!updated.count) return NextResponse.json({ error: "تغيّرت حالة الحجز. حدّث الصفحة." }, { status: 409 });
  return NextResponse.json({ status: "COMPLETED" });
}

