import { NextResponse } from "next/server";
import { getAuthenticatedProfile } from "@/lib/auth-server";
import { prisma } from "@/lib/prisma";
import { getPrivateIdentityStorage } from "@/lib/supabase/admin";

export async function GET(request: Request) {
  const auth = await getAuthenticatedProfile(request);
  if (!auth) return NextResponse.json({ error: "سجّل الدخول أولاً." }, { status: 401 });
  if (auth.role !== "ADMIN") return NextResponse.json({ error: "غير مصرح." }, { status: 403 });
  const disputes = await prisma.dispute.findMany({
    where: { status: { in: ["OPEN", "UNDER_REVIEW"] } },
    include: {
      openedBy: { select: { name: true, email: true } },
      booking: {
        include: {
          item: { select: { title: true } },
          renter: { select: { name: true } },
          handoverEvidence: { select: { id: true, objectPath: true, uploadedById: true, type: true, createdAt: true } },
        },
      },
    },
    orderBy: { createdAt: "asc" },
  });
  try {
    const storage = await getPrivateIdentityStorage();
    const records = await Promise.all(disputes.map(async (dispute) => ({
      ...dispute,
      booking: {
        ...dispute.booking,
        handoverEvidence: await Promise.all(dispute.booking.handoverEvidence.map(async (evidence) => {
          const { data } = await storage.createSignedUrl(evidence.objectPath, 300);
          return { id: evidence.id, type: evidence.type, uploadedById: evidence.uploadedById, createdAt: evidence.createdAt, url: data?.signedUrl ?? null };
        })),
      },
    })));
    return NextResponse.json({ disputes: records });
  } catch {
    return NextResponse.json({ error: "تعذّر تجهيز روابط أدلة النزاع الخاصة." }, { status: 503 });
  }
}

export async function PATCH(request: Request) {
  const auth = await getAuthenticatedProfile(request);
  if (!auth) return NextResponse.json({ error: "سجّل الدخول أولاً." }, { status: 401 });
  if (auth.role !== "ADMIN") return NextResponse.json({ error: "غير مصرح." }, { status: 403 });
  let body: { disputeId?: string; decision?: string; resolution?: string };
  try { body = await request.json(); } catch { return NextResponse.json({ error: "الطلب غير صالح." }, { status: 400 }); }
  if (!body.disputeId || !["resolve", "reject"].includes(body.decision ?? "") || (body.resolution ?? "").trim().length < 8) return NextResponse.json({ error: "أدخل القرار وشرح المعالجة." }, { status: 400 });
  const dispute = await prisma.dispute.findUnique({ where: { id: body.disputeId }, include: { booking: true } });
  if (!dispute || !["OPEN", "UNDER_REVIEW"].includes(dispute.status)) return NextResponse.json({ error: "النزاع غير متاح." }, { status: 409 });
  const nextStatus = body.decision === "resolve" ? "RESOLVED" : "REJECTED";
  try {
    await prisma.$transaction(async (tx) => {
      await tx.dispute.update({ where: { id: dispute.id }, data: { status: nextStatus, resolution: body.resolution!.trim().slice(0, 3000), resolvedAt: new Date(), resolvedById: auth.id } });
      await tx.booking.update({ where: { id: dispute.bookingId }, data: { status: dispute.booking.status === "DISPUTED" ? dispute.bookingStatusBefore : dispute.booking.status } });
    });
    return NextResponse.json({ status: nextStatus });
  } catch { return NextResponse.json({ error: "تعذّر تسجيل قرار النزاع." }, { status: 503 }); }
}

