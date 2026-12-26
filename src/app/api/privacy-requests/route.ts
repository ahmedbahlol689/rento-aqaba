import { NextResponse } from "next/server";
import { getAuthenticatedProfile } from "@/lib/auth-server";
import { prisma } from "@/lib/prisma";

const requestTypes = ["ACCESS", "CORRECT", "DELETE", "OBJECT", "WITHDRAW_CONSENT", "COMPLAINT"] as const;

export async function GET(request: Request) {
  const profile = await getAuthenticatedProfile(request);
  if (!profile) return NextResponse.json({ error: "سجّل الدخول لعرض طلبات الخصوصية." }, { status: 401 });
  const requests = await prisma.privacyRequest.findMany({
    where: { userId: profile.id },
    select: { id: true, type: true, status: true, details: true, resolution: true, createdAt: true, updatedAt: true, resolvedAt: true },
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json({ requests });
}

export async function POST(request: Request) {
  const profile = await getAuthenticatedProfile(request);
  if (!profile) return NextResponse.json({ error: "سجّل الدخول أولاً." }, { status: 401 });
  let body: { type?: string; details?: string };
  try { body = await request.json(); } catch { return NextResponse.json({ error: "الطلب غير صالح." }, { status: 400 }); }
  const details = (body.details ?? "").trim();
  if (!requestTypes.includes(body.type as typeof requestTypes[number]) || details.length < 8 || details.length > 3000) {
    return NextResponse.json({ error: "اختر نوع الطلب واكتب توضيحاً من ٨ إلى ٣٠٠٠ حرف." }, { status: 400 });
  }
  const type = body.type as typeof requestTypes[number];
  const pending = await prisma.privacyRequest.findFirst({
    where: { userId: profile.id, type, status: { in: ["OPEN", "UNDER_REVIEW"] } },
    select: { id: true },
  });
  if (pending) return NextResponse.json({ error: "لديك طلب مفتوح من هذا النوع بالفعل." }, { status: 409 });
  const created = await prisma.privacyRequest.create({ data: { userId: profile.id, type, details }, select: { id: true, type: true, status: true, createdAt: true } });
  return NextResponse.json({ request: created }, { status: 201 });
}
