import { randomInt } from "node:crypto";
import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { getAuthenticatedProfile } from "@/lib/auth-server";
import { prisma } from "@/lib/prisma";

export async function PATCH(request: Request, context: { params: Promise<{ bookingId: string }> }) {
  const profile = await getAuthenticatedProfile(request);
  if (!profile) return NextResponse.json({ error: "سجّل الدخول أولاً." }, { status: 401 });
  const { bookingId } = await context.params;
  let body: { action?: string; reason?: string };
  try { body = await request.json(); } catch { return NextResponse.json({ error: "الطلب غير صالح." }, { status: 400 }); }
  if (body.action !== "approve" && body.action !== "reject") return NextResponse.json({ error: "الإجراء غير مدعوم." }, { status: 400 });

  try {
    const outcome = await prisma.$transaction(async (tx) => {
      const booking = await tx.booking.findUnique({ where: { id: bookingId }, include: { item: true } });
      if (!booking) return { error: "الحجز غير موجود.", status: 404 as const };
      if (booking.item.ownerId !== profile.id) return { error: "غير مصرح لك بإدارة هذا الحجز.", status: 403 as const };
      if (booking.status !== "PENDING_APPROVAL") return { error: "لم يعد هذا الطلب بانتظار الموافقة.", status: 409 as const };
      if (booking.requestExpiresAt && booking.requestExpiresAt <= new Date()) {
        await tx.booking.update({ where: { id: booking.id }, data: { status: "EXPIRED" } });
        return { error: "انتهت مهلة الطلب، أرسل طلباً جديداً.", status: 409 as const };
      }
      if (body.action === "reject") {
        const updated = await tx.booking.update({ where: { id: booking.id }, data: { status: "CANCELLED", cancelledAt: new Date(), cancellationReason: body.reason?.slice(0, 500) || "رفض المالك", cancelledById: profile.id, cancelledByRole: "LENDER" } });
        return { booking: updated };
      }
      if (booking.locationReviewStatus === "PENDING") return { error: "طلب الحجز بانتظار مراجعة إشارة الموقع من فريق رنتو.", status: 403 as const };
      if (booking.locationReviewStatus === "REJECTED") return { error: "تعذّر اعتماد إشارة الموقع لهذا الطلب.", status: 403 as const };
      if (!booking.item.isAvailable || !booking.item.isApproved || booking.item.approvalStatus !== "APPROVED") return { error: "الإعلان غير متاح حالياً.", status: 409 as const };
      const conflict = await tx.booking.findFirst({
        where: { id: { not: booking.id }, itemId: booking.itemId, status: { in: ["APPROVED", "PAID", "ACTIVE", "DISPUTED"] }, startDate: { lt: booking.endDate }, endDate: { gt: booking.startDate } },
        select: { id: true },
      });
      if (conflict) return { error: "تم قبول حجز آخر للفترة نفسها.", status: 409 as const };
      const updated = await tx.booking.update({ where: { id: booking.id }, data: { status: "APPROVED", handoverCode: String(randomInt(10000000, 100000000)) } });
      return { booking: updated };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    if ("error" in outcome) return NextResponse.json({ error: outcome.error }, { status: outcome.status });
    return NextResponse.json({ booking: { id: outcome.booking.id, status: outcome.booking.status } });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") {
      return NextResponse.json({ error: "تغيّرت حالة الحجز بالتزامن. حدّث الصفحة وحاول مرة أخرى." }, { status: 409 });
    }
    return NextResponse.json({ error: "تعذّرت معالجة الطلب." }, { status: 503 });
  }
}





