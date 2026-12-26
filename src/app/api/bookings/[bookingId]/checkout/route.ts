import { NextResponse } from "next/server";
import { getAuthenticatedProfile } from "@/lib/auth-server";
import { prisma } from "@/lib/prisma";
import { createPaymentSession } from "@/lib/server-integrations";

export async function POST(request: Request, context: { params: Promise<{ bookingId: string }> }) {
  const profile = await getAuthenticatedProfile(request);
  if (!profile) return NextResponse.json({ error: "سجّل الدخول أولاً." }, { status: 401 });
  const { bookingId } = await context.params;
  const booking = await prisma.booking.findUnique({ where: { id: bookingId } });
  if (!booking || booking.renterId !== profile.id) return NextResponse.json({ error: "الحجز غير موجود." }, { status: 404 });
  if (booking.status !== "APPROVED") return NextResponse.json({ error: "الدفع متاح بعد موافقة المالك." }, { status: 409 });
  try {
    const session = await createPaymentSession({ bookingId, amount: Number(booking.totalPrice), currency: "JOD" });
    if (!session.checkoutUrl) return NextResponse.json({ error: "بوابة الدفع غير مفعّلة. لم يتم تحصيل أي مبلغ." }, { status: 503 });
    return NextResponse.json({ checkoutUrl: session.checkoutUrl });
  } catch {
    return NextResponse.json({ error: "بوابة الدفع لم تُربط بعد. لم يتم تحصيل أي مبلغ." }, { status: 503 });
  }
}
