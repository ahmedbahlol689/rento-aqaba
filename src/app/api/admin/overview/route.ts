import { NextResponse } from "next/server";
import { getAuthenticatedProfile } from "@/lib/auth-server";
import { prisma } from "@/lib/prisma";
export async function GET(request: Request) {
  const profile = await getAuthenticatedProfile(request);
  if (!profile) return NextResponse.json({ error: "سجّل الدخول أولاً." }, { status: 401 });
  if (profile.role !== "ADMIN") return NextResponse.json({ error: "غير مصرح." }, { status: 403 });
  const [users, items, bookings, pendingBookings, completed] = await Promise.all([
    prisma.user.count(), prisma.item.count(), prisma.booking.count(),
    prisma.booking.count({ where: { status: "PENDING_APPROVAL" } }),
    prisma.booking.aggregate({ where: { status: "COMPLETED" }, _sum: { itemFee: true, serviceFee: true } }),
  ]);
  return NextResponse.json({ users, items, bookings, pendingBookings, transactionVolume: Number(completed._sum.itemFee ?? 0), platformCommission: Number(completed._sum.serviceFee ?? 0) });
}



