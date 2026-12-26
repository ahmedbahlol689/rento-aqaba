import { NextResponse } from "next/server";
import { getAuthenticatedProfile } from "@/lib/auth-server";
import { prisma } from "@/lib/prisma";
import { getPrivateIdentityStorage } from "@/lib/supabase/admin";

export async function GET(request: Request, context: { params: Promise<{ bookingId: string }> }) {
  const profile = await getAuthenticatedProfile(request);
  if (!profile) return NextResponse.json({ error: "سجّل الدخول أولاً." }, { status: 401 });
  const { bookingId } = await context.params;
  const booking = await prisma.booking.findUnique({ where: { id: bookingId }, include: { item: { select: { ownerId: true } } } });
  if (!booking || (booking.renterId !== profile.id && booking.item.ownerId !== profile.id)) return NextResponse.json({ error: "الحجز غير موجود." }, { status: 404 });
  const evidence = await prisma.handoverEvidence.findMany({ where: { bookingId }, orderBy: { createdAt: "asc" } });
  const storage = await getPrivateIdentityStorage();
  const records = await Promise.all(evidence.map(async (entry) => {
    const { data } = await storage.createSignedUrl(entry.objectPath, 300);
    return { id: entry.id, type: entry.type, uploadedById: entry.uploadedById, createdAt: entry.createdAt, url: data?.signedUrl ?? null };
  }));
  return NextResponse.json({ evidence: records });
}

export async function POST(request: Request, context: { params: Promise<{ bookingId: string }> }) {
  const profile = await getAuthenticatedProfile(request);
  if (!profile) return NextResponse.json({ error: "سجّل الدخول أولاً." }, { status: 401 });
  const { bookingId } = await context.params;
  let body: { path?: string; kind?: string };
  try { body = await request.json(); } catch { return NextResponse.json({ error: "الطلب غير صالح." }, { status: 400 }); }
  if (!body.path || !["PICKUP", "RETURN"].includes(body.kind ?? "")) return NextResponse.json({ error: "الصورة أو نوع التسليم غير صالح." }, { status: 400 });
  const root = "handover/" + bookingId + "/" + profile.id + "/";
  if (!body.path.startsWith(root)) return NextResponse.json({ error: "مسار الصورة غير صالح." }, { status: 400 });
  const booking = await prisma.booking.findUnique({ where: { id: bookingId }, include: { item: { select: { ownerId: true } } } });
  if (!booking || (booking.renterId !== profile.id && booking.item.ownerId !== profile.id)) return NextResponse.json({ error: "الحجز غير موجود." }, { status: 404 });
  try {
    const storage = await getPrivateIdentityStorage();
    const { data: files, error } = await storage.list(root);
    const filename = body.path.slice(root.length);
    if (error || !(files ?? []).some((file) => file.name === filename)) return NextResponse.json({ error: "لم يتم العثور على صورة مرفوعة بهذا المسار." }, { status: 400 });
    const evidence = await prisma.handoverEvidence.create({ data: { bookingId, uploadedById: profile.id, type: body.kind as "PICKUP" | "RETURN", objectPath: body.path } });
    return NextResponse.json({ evidence: { id: evidence.id, type: evidence.type, createdAt: evidence.createdAt } }, { status: 201 });
  } catch { return NextResponse.json({ error: "تعذّر تسجيل صورة التسليم." }, { status: 503 }); }
}


