import { NextResponse } from "next/server";
import { getAuthenticatedProfile } from "@/lib/auth-server";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request) {
  const profile = await getAuthenticatedProfile(request);
  if (!profile) return NextResponse.json({ error: "سجّل الدخول أولاً." }, { status: 401 });
  if (profile.role !== "ADMIN") return NextResponse.json({ error: "غير مصرح." }, { status: 403 });
  const requests = await prisma.privacyRequest.findMany({
    where: { status: { in: ["OPEN", "UNDER_REVIEW"] } },
    include: { user: { select: { id: true, name: true, email: true, phone: true } } },
    orderBy: { createdAt: "asc" },
  });
  return NextResponse.json({ requests });
}

export async function PATCH(request: Request) {
  const profile = await getAuthenticatedProfile(request);
  if (!profile) return NextResponse.json({ error: "سجّل الدخول أولاً." }, { status: 401 });
  if (profile.role !== "ADMIN") return NextResponse.json({ error: "غير مصرح." }, { status: 403 });
  let body: { requestId?: string; decision?: string; resolution?: string };
  try { body = await request.json(); } catch { return NextResponse.json({ error: "الطلب غير صالح." }, { status: 400 }); }
  const resolution = (body.resolution ?? "").trim();
  if (!body.requestId || !["UNDER_REVIEW", "COMPLETED", "REJECTED"].includes(body.decision ?? "") || resolution.length < 8 || resolution.length > 3000) {
    return NextResponse.json({ error: "اختر الحالة واكتب ملاحظة معالجة من ٨ إلى ٣٠٠٠ حرف." }, { status: 400 });
  }
  const terminal = body.decision === "COMPLETED" || body.decision === "REJECTED";
  const result = await prisma.privacyRequest.updateMany({
    where: { id: body.requestId, status: { in: ["OPEN", "UNDER_REVIEW"] } },
    data: {
      status: body.decision as "UNDER_REVIEW" | "COMPLETED" | "REJECTED",
      resolution,
      resolvedAt: terminal ? new Date() : null,
      resolvedById: terminal ? profile.id : null,
    },
  });
  if (!result.count) return NextResponse.json({ error: "هذا الطلب لم يعد قيد المعالجة." }, { status: 409 });
  return NextResponse.json({ status: body.decision });
}
