import { NextResponse } from "next/server";
import { differenceInCalendarDays, isValid } from "date-fns";
import { Prisma } from "@prisma/client";
import { getAuthenticatedProfile } from "@/lib/auth-server";
import { prisma } from "@/lib/prisma";
import { calculateRentalFees, PLATFORM_COMMISSION_RATE } from "@/lib/pricing";
import { checkCurrentJordanLocation, type DeviceLocation } from "@/lib/location-check";

const blockingStatuses = ["PENDING_APPROVAL", "APPROVED", "PAID", "ACTIVE", "DISPUTED"] as const;

function parseDate(value?: string) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(value + "T00:00:00.000Z");
  return isValid(date) && date.toISOString().slice(0, 10) === value ? date : null;
}

async function userCanRent(userId: string) {
  const latest = await prisma.verificationDocument.findFirst({ where: { userId }, orderBy: { createdAt: "desc" } });
  return Boolean(latest && latest.status === "APPROVED" && latest.faceMatchPassed && latest.livenessPassed &&
    (!latest.documentExpiresAt || latest.documentExpiresAt > new Date()));
}

export async function GET(request: Request) {
  const profile = await getAuthenticatedProfile(request);
  if (!profile) return NextResponse.json({ error: "سجّل الدخول أولاً." }, { status: 401 });
  await prisma.booking.updateMany({
    where: { status: "PENDING_APPROVAL", requestExpiresAt: { lte: new Date() } },
    data: { status: "EXPIRED" },
  });
  const scope = new URL(request.url).searchParams.get("scope");
  const where = scope === "owner"
    ? { item: { ownerId: profile.id } }
    : scope === "renter"
      ? { renterId: profile.id }
      : { OR: [{ renterId: profile.id }, { item: { ownerId: profile.id } }] };
  const bookings = await prisma.booking.findMany({
    where,
    include: {
      item: { select: { id: true, slug: true, title: true, images: true, area: true, ownerId: true, owner: { select: { name: true } } } },
      renter: { select: { id: true, name: true, avatarUrl: true, isVerified: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
  return NextResponse.json({ bookings: bookings.map((booking) => ({ ...booking, handoverCode: booking.renterId === profile.id ? booking.handoverCode : null })) });
}

export async function POST(request: Request) {
  const profile = await getAuthenticatedProfile(request);
  if (!profile) return NextResponse.json({ error: "سجّل الدخول وأكّد بريدك ورقم هاتفك أولاً." }, { status: 401 });
  await prisma.booking.updateMany({ where: { status: "PENDING_APPROVAL", requestExpiresAt: { lte: new Date() } }, data: { status: "EXPIRED" } });
  if (!profile.emailVerified || !profile.phoneVerified) return NextResponse.json({ error: "تأكيد البريد والهاتف مطلوب للحجز." }, { status: 403 });
  if (!profile.isVerified || !(await userCanRent(profile.id))) {
    return NextResponse.json({ error: "أكمل التحقق من الهوية والوجه والحيوية قبل الحجز." }, { status: 403 });
  }

  let body: { itemSlug?: string; startDate?: string; endDate?: string; agreementAccepted?: boolean; location?: DeviceLocation };
  try { body = await request.json(); } catch { return NextResponse.json({ error: "طلب غير صالح." }, { status: 400 }); }
  const start = parseDate(body.startDate);
  const end = parseDate(body.endDate);
  if (!body.itemSlug || !start || !end || body.agreementAccepted !== true) {
    return NextResponse.json({ error: "تحقق من الغرض والتواريخ والموافقة على الاتفاق." }, { status: 400 });
  }
  const totalDays = differenceInCalendarDays(end, start);
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  if (start < today || totalDays < 1 || totalDays > 90) {
    return NextResponse.json({ error: "اختر فترة مستقبلية من يوم إلى ٩٠ يوماً." }, { status: 400 });
  }

  const item = await prisma.item.findUnique({ where: { slug: body.itemSlug }, include: { owner: true } });
  if (!item || !item.isAvailable || !item.isApproved || item.approvalStatus !== "APPROVED") {
    return NextResponse.json({ error: "هذا الغرض غير متاح للحجز حالياً." }, { status: 404 });
  }
  if (item.ownerId === profile.id) return NextResponse.json({ error: "لا يمكنك حجز غرضك." }, { status: 400 });
  if (!item.owner.isVerified || !(await userCanRent(item.ownerId))) return NextResponse.json({ error: "حساب المالك لم يكتمل التحقق من الهوية والوجه والحيوية." }, { status: 403 });

  const location = await checkCurrentJordanLocation(request, body.location);
  if (location.status === "OUTSIDE") return NextResponse.json({ error: "يجب أن تكون داخل الأردن بدقة موقع مناسبة لإرسال طلب الحجز." }, { status: 403 });
  if (location.status === "UNAVAILABLE") return NextResponse.json({ error: "التحقق من الموقع غير مفعّل. إعداد مزود الموقع مطلوب قبل قبول الحجوزات." }, { status: 503 });
  const fees = calculateRentalFees(Number(item.dailyPrice), totalDays, Number(item.securityDeposit), item.weeklyPrice ? Number(item.weeklyPrice) : null);
  try {
    const booking = await prisma.$transaction(async (tx) => {
      const conflict = await tx.booking.findFirst({
        where: {
          itemId: item.id,
          status: { in: [...blockingStatuses] },
          startDate: { lt: end },
          endDate: { gt: start },
        },
        select: { id: true },
      });
      if (conflict) return null;
      return tx.booking.create({
        data: {
          itemId: item.id,
          renterId: profile.id,
          startDate: start,
          endDate: end,
          totalDays,
          ...fees,
          commissionRate: PLATFORM_COMMISSION_RATE,
          status: "PENDING_APPROVAL",
          agreementAt: new Date(),
          agreementVersion: "rento-2026-10-v1",
          requestExpiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
          locationReviewStatus: location.status === "PENDING" ? "PENDING" : "CLEAR",
          locationRiskSummary: location.signals ? JSON.parse(JSON.stringify(location.signals)) as Prisma.InputJsonValue : undefined,
        },
        select: { id: true, status: true, locationReviewStatus: true, requestExpiresAt: true, startDate: true, endDate: true, totalDays: true, itemFee: true, serviceFee: true, depositAmount: true, totalPrice: true },
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

    if (!booking) return NextResponse.json({ error: "التواريخ حُجزت بالفعل. اختر فترة أخرى." }, { status: 409 });
    return NextResponse.json({ booking, persisted: true }, { status: 201 });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") {
      return NextResponse.json({ error: "يوجد طلب حجز متزامن لهذه الفترة. حدّث التواريخ وحاول مرة أخرى." }, { status: 409 });
    }
    return NextResponse.json({ error: "تعذّر حفظ الحجز. تأكد من تشغيل قاعدة البيانات وترحيلاتها." }, { status: 503 });
  }
}











