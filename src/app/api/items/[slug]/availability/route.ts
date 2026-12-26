import { NextResponse } from "next/server";
import { differenceInCalendarDays, isValid } from "date-fns";
import { isDatabaseConfigured } from "@/lib/server-config";
import { prisma } from "@/lib/prisma";

function date(value: string | null) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const parsed = new Date(value + "T00:00:00.000Z");
  return isValid(parsed) && parsed.toISOString().slice(0, 10) === value ? parsed : null;
}

export async function GET(request: Request, context: { params: Promise<{ slug: string }> }) {
  if (!isDatabaseConfigured) return NextResponse.json({ available: false, reason: "DATABASE_NOT_CONFIGURED" }, { status: 503 });
  const { slug } = await context.params;
  const search = new URL(request.url).searchParams;
  const start = date(search.get("startDate"));
  const end = date(search.get("endDate"));
  if (!start || !end || end <= start) return NextResponse.json({ available: false, reason: "INVALID_DATES" }, { status: 400 });
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const days = differenceInCalendarDays(end, start);
  if (start < today || days < 1 || days > 90) return NextResponse.json({ available: false, reason: "INVALID_DATES" }, { status: 400 });
  const item = await prisma.item.findUnique({ where: { slug }, select: { id: true, isAvailable: true, isApproved: true, approvalStatus: true } });
  if (!item || !item.isAvailable || !item.isApproved || item.approvalStatus !== "APPROVED") return NextResponse.json({ available: false, reason: "ITEM_UNAVAILABLE" });
  await prisma.booking.updateMany({ where: { itemId: item.id, status: "PENDING_APPROVAL", requestExpiresAt: { lte: new Date() } }, data: { status: "EXPIRED" } });
  const conflict = await prisma.booking.findFirst({
    where: {
      itemId: item.id,
      startDate: { lt: end },
      endDate: { gt: start },
      OR: [
        { status: { in: ["APPROVED", "PAID", "ACTIVE", "DISPUTED"] } },
        { status: "PENDING_APPROVAL", OR: [{ requestExpiresAt: null }, { requestExpiresAt: { gt: new Date() } }] },
      ],
    },
    select: { id: true },
  });
  return NextResponse.json({ available: !conflict, reason: conflict ? "DATES_TAKEN" : "AVAILABLE" });
}


