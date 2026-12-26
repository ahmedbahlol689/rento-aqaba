import { NextResponse } from "next/server";
import { getAuthenticatedProfile } from "@/lib/auth-server";
import { prisma } from "@/lib/prisma";
import { calculateCancellationFee } from "@/lib/pricing";

const cancellable = ["PENDING_APPROVAL", "APPROVED", "PAID"] as const;
export async function POST(request: Request, context: { params: Promise<{ bookingId: string }> }) {
  const profile = await getAuthenticatedProfile(request);
  if (!profile) return NextResponse.json({ error: "سجّل الدخول أولاً." }, { status: 401 });
  const { bookingId } = await context.params;
  let body: { reason?: string };
  try { body = await request.json(); } catch { body = {}; }
  const booking = await prisma.booking.findUnique({ where: { id: bookingId }, include: { item: { select: { ownerId: true } } } });
  if (!booking) return NextResponse.json({ error: "الحجز غير موجود." }, { status: 404 });
  const isRenter = booking.renterId === profile.id;
  const isLender = booking.item.ownerId === profile.id;
  if (!isRenter && !isLender && profile.role !== "ADMIN") return NextResponse.json({ error: "غير مصرح لك بإدارة هذا الحجز." }, { status: 403 });
  if (!cancellable.includes(booking.status as typeof cancellable[number])) return NextResponse.json({ error: "لا يمكن إلغاء الحجز بعد بدء الإيجار أو فتح نزاع." }, { status: 409 });
  if (booking.startDate <= new Date()) return NextResponse.json({ error: "بدأت مدة الإيجار. استخدم مسار النزاع بدلاً من الإلغاء." }, { status: 409 });
  const actor = profile.role === "ADMIN" && !isRenter && !isLender ? "ADMIN" : isLender ? "LENDER" : "RENTER";
  const hoursUntilStart = (booking.startDate.getTime() - Date.now()) / 3_600_000;
  const cancellationFee = calculateCancellationFee(Number(booking.itemFee), hoursUntilStart, actor !== "RENTER");
  const reason = (body.reason ?? "").trim().slice(0, 500);

  try {
    const result = await prisma.booking.updateMany({
      where: { id: booking.id, status: { in: [...cancellable] } },
      data: { status: "CANCELLED", cancelledAt: new Date(), cancellationFee, cancellationReason: reason || null, cancelledById: profile.id, cancelledByRole: actor },
    });
    if (!result.count) return NextResponse.json({ error: "تغيّرت حالة الحجز. حدّث الصفحة وحاول مرة أخرى." }, { status: 409 });
    return NextResponse.json({ status: "CANCELLED", cancellationFee, depositRefundable: true });
  } catch {
    return NextResponse.json({ error: "تعذّر إلغاء الحجز." }, { status: 503 });
  }
}

