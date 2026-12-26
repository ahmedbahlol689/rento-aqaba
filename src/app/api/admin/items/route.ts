import { NextResponse } from "next/server";
import { getAuthenticatedProfile } from "@/lib/auth-server";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request) {
  const auth = await getAuthenticatedProfile(request);
  if (!auth) return NextResponse.json({ error: "سجّل الدخول أولاً." }, { status: 401 });
  if (auth.role !== "ADMIN") return NextResponse.json({ error: "غير مصرح." }, { status: 403 });
  const items = await prisma.item.findMany({ where: { approvalStatus: "PENDING" }, include: { owner: { select: { id: true, name: true, isVerified: true } }, category: { select: { nameAr: true } } }, orderBy: { createdAt: "asc" } });
  return NextResponse.json({ items });
}

export async function PATCH(request: Request) {
  const auth = await getAuthenticatedProfile(request);
  if (!auth) return NextResponse.json({ error: "سجّل الدخول أولاً." }, { status: 401 });
  if (auth.role !== "ADMIN") return NextResponse.json({ error: "غير مصرح." }, { status: 403 });
  let body: { itemId?: string; decision?: string; reason?: string };
  try { body = await request.json(); } catch { return NextResponse.json({ error: "الطلب غير صالح." }, { status: 400 }); }
  if (!body.itemId || !["approve", "reject"].includes(body.decision ?? "")) return NextResponse.json({ error: "حدد الإعلان والقرار." }, { status: 400 });
  if (body.decision === "reject" && (body.reason ?? "").trim().length < 5) return NextResponse.json({ error: "اكتب سبب الرفض." }, { status: 400 });
  const result = await prisma.item.updateMany({
    where: { id: body.itemId, approvalStatus: "PENDING" },
    data: body.decision === "approve"
      ? { approvalStatus: "APPROVED", isApproved: true, isAvailable: true, moderationNote: null, moderatedById: auth.id, moderatedAt: new Date() }
      : { approvalStatus: "REJECTED", isApproved: false, isAvailable: false, moderationNote: body.reason!.trim().slice(0, 1000), moderatedById: auth.id, moderatedAt: new Date() },
  });
  if (!result.count) return NextResponse.json({ error: "الإعلان غير موجود أو تمت مراجعته." }, { status: 409 });
  return NextResponse.json({ status: body.decision === "approve" ? "APPROVED" : "REJECTED" });
}

