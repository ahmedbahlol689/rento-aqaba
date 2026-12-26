import { NextResponse } from "next/server";
import { getAuthenticatedProfile } from "@/lib/auth-server";
import { prisma } from "@/lib/prisma";
import { calculateCancellationFee } from "@/lib/pricing";

export async function POST(request: Request, context: { params: Promise<{ bookingId: string }> }) {
  const profile = await getAuthenticatedProfile(request);
  if (!profile) return NextResponse.json({ error: "سجّل الدخول أولاً." }, { status: 401 });
  const { bookingId } = await context.params;
  let body: { reason?: string };
  try { body = await request.json(); } catch { body = {}; }
  const booking = await prisma.booking.findUnique({ where: { id: bookingId }, include: { item: { select: { ownerId: true } } } });
  if (!booking) return NextResponse.json({ error: "الحجز غير موجود." }, { status: 404 });
  if (booking.renterId !== profile.id && booking.item.ownerId !== profile.id) return NextResponse.json({ error: "غير مصرح لك بإدارة هذا الحجز." }, { status: 403 });
  if (!["ACTIVE", "COMPLETED"].includes(booking.status)) return NextResponse.json({ error: "يمكن فتح نزاع بعد استلام الغرض أو إكمال الحجز فقط." }, { status: 409 });
  const subject = (body.reason ?? "").trim().slice(0, 120);
  if (subject.length < 8) return NextResponse.json({ error: "اكتب وصفاً واضحاً للمشكلة (٨ أحرف على الأقل)." }, { status: 400 });
  try {
    const dispute = await prisma.$transaction(async (tx) => {
      const existing = await tx.dispute.findFirst({ where: { bookingId, status: { in: ["OPEN", "UNDER_REVIEW"] } } });
      if (existing) return existing;
      const created = await tx.dispute.create({ data: { bookingId, openedById: profile.id, subject: subject.slice(0, 80), description: subject, bookingStatusBefore: booking.status } });
      await tx.booking.update({ where: { id: bookingId }, data: { status: "DISPUTED" } });
      return created;
    });
    return NextResponse.json({ dispute }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "تعذّر فتح النزاع." }, { status: 503 });
  }
}


