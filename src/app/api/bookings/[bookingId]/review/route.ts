import { NextResponse } from "next/server";
import { getAuthenticatedProfile } from "@/lib/auth-server";
import { prisma } from "@/lib/prisma";

export async function POST(request: Request, context: { params: Promise<{ bookingId: string }> }) {
  const profile = await getAuthenticatedProfile(request);
  if (!profile) return NextResponse.json({ error: "سجّل الدخول أولاً." }, { status: 401 });
  const { bookingId } = await context.params;
  let body: { rating?: number; comment?: string };
  try { body = await request.json(); } catch { return NextResponse.json({ error: "الطلب غير صالح." }, { status: 400 }); }
  const rating = Number(body.rating);
  const comment = (body.comment ?? "").trim().slice(0, 2000);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return NextResponse.json({ error: "التقييم من ١ إلى ٥." }, { status: 400 });
  const booking = await prisma.booking.findUnique({ where: { id: bookingId }, include: { item: { select: { ownerId: true } }, review: true } });
  if (!booking || booking.renterId !== profile.id) return NextResponse.json({ error: "الحجز غير موجود." }, { status: 404 });
  if (booking.status !== "COMPLETED" || booking.review) return NextResponse.json({ error: "يمكن تقييم الحجز المكتمل مرة واحدة." }, { status: 409 });
  const review = await prisma.review.create({ data: { bookingId, reviewerId: profile.id, revieweeId: booking.item.ownerId, rating, comment: comment || null } });
  return NextResponse.json({ review }, { status: 201 });
}
