import { NextResponse } from "next/server";
import { getAuthenticatedProfile } from "@/lib/auth-server";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request) {
  const profile = await getAuthenticatedProfile(request);
  if (!profile) return NextResponse.json({ error: "سجّل الدخول أولاً." }, { status: 401 });
  if (profile.role !== "ADMIN") return NextResponse.json({ error: "هذه الصفحة لمسؤولي رنتو فقط." }, { status: 403 });
  const bookings = await prisma.booking.findMany({
    where: { locationReviewStatus: "PENDING" },
    include: { renter: { select: { name: true, email: true, phone: true } }, item: { select: { title: true, area: true } } },
    orderBy: { createdAt: "asc" },
  });
  return NextResponse.json({ bookings: bookings.map((booking) => ({
    id: booking.id, createdAt: booking.createdAt, startDate: booking.startDate, endDate: booking.endDate,
    status: booking.status, locationRiskSummary: booking.locationRiskSummary,
    renter: booking.renter, item: booking.item,
  })) });
}

export async function PATCH(request: Request) {
  const profile = await getAuthenticatedProfile(request);
  if (!profile) return NextResponse.json({ error: "سجّل الدخول أولاً." }, { status: 401 });
  if (profile.role !== "ADMIN") return NextResponse.json({ error: "غير مصرح." }, { status: 403 });
  let body: { bookingId?: string; decision?: string };
  try { body = await request.json(); } catch { return NextResponse.json({ error: "الطلب غير صالح." }, { status: 400 }); }
  if (!body.bookingId || !["approve", "reject"].includes(body.decision ?? "")) return NextResponse.json({ error: "حدد الطلب والقرار." }, { status: 400 });
  const result = await prisma.booking.updateMany({
    where: { id: body.bookingId, locationReviewStatus: "PENDING", status: "PENDING_APPROVAL" },
    data: body.decision === "approve"
      ? { locationReviewStatus: "APPROVED" }
      : { locationReviewStatus: "REJECTED", status: "CANCELLED", cancelledAt: new Date(), cancellationReason: "تعذّر اجتياز مراجعة إشارة الموقع.", cancelledById: profile.id, cancelledByRole: "ADMIN" },
  });
  if (!result.count) return NextResponse.json({ error: "الطلب لم يعد قيد المراجعة." }, { status: 409 });
  return NextResponse.json({ status: body.decision === "approve" ? "APPROVED" : "REJECTED" });
}
