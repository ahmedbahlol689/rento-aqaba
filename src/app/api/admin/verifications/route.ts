import { NextResponse } from "next/server";
import { getAuthenticatedProfile } from "@/lib/auth-server";
import { prisma } from "@/lib/prisma";
import { getPrivateIdentityStorage } from "@/lib/supabase/admin";

export async function GET(request: Request) {
  const auth = await getAuthenticatedProfile(request);
  if (!auth) return NextResponse.json({ error: "سجّل الدخول أولاً." }, { status: 401 });
  if (auth.role !== "ADMIN") return NextResponse.json({ error: "هذه العملية متاحة لمسؤولي رنتو فقط." }, { status: 403 });
  const docs = await prisma.verificationDocument.findMany({
    where: { status: "PENDING" },
    include: { user: { select: { id: true, name: true, email: true, phone: true, createdAt: true } } },
    orderBy: { createdAt: "asc" },
  });
  try {
    const storage = await getPrivateIdentityStorage();
    const records = await Promise.all(docs.map(async (doc) => {
      const [front, back, selfie] = await Promise.all([
        storage.createSignedUrl(doc.idFrontPath, 300),
        doc.idBackPath ? storage.createSignedUrl(doc.idBackPath, 300) : Promise.resolve({ data: null, error: null }),
        storage.createSignedUrl(doc.selfiePath, 300),
      ]);
      return {
        id: doc.id, user: doc.user, documentType: doc.documentType,
        documentExpiresAt: doc.documentExpiresAt, createdAt: doc.createdAt,
        images: { front: front.data?.signedUrl ?? null, back: back.data?.signedUrl ?? null, selfie: selfie.data?.signedUrl ?? null },
      };
    }));
    return NextResponse.json({ requests: records });
  } catch {
    return NextResponse.json({ error: "تعذّر إنشاء روابط المراجعة الخاصة." }, { status: 503 });
  }
}

export async function PATCH(request: Request) {
  const auth = await getAuthenticatedProfile(request);
  if (!auth) return NextResponse.json({ error: "سجّل الدخول أولاً." }, { status: 401 });
  if (auth.role !== "ADMIN") return NextResponse.json({ error: "هذه العملية متاحة لمسؤولي رنتو فقط." }, { status: 403 });
  let body: { verificationId?: string; decision?: string; reason?: string; faceMatchPassed?: boolean; livenessPassed?: boolean };
  try { body = await request.json(); } catch { return NextResponse.json({ error: "الطلب غير صالح." }, { status: 400 }); }
  if (!body.verificationId || (body.decision !== "approve" && body.decision !== "reject")) return NextResponse.json({ error: "حدد طلب التحقق والقرار." }, { status: 400 });
  if (body.decision === "reject" && (body.reason ?? "").trim().length < 5) return NextResponse.json({ error: "اكتب سبب الرفض حتى يتمكن المستخدم من تصحيح طلبه." }, { status: 400 });
  if (body.decision === "approve" && (body.faceMatchPassed !== true || body.livenessPassed !== true)) {
    return NextResponse.json({ error: "الموافقة تتطلب إتمام مطابقة الوجه وفحص الحيوية المباشر وتوثيقهما." }, { status: 400 });
  }

  try {
    const doc = await prisma.verificationDocument.findUnique({ where: { id: body.verificationId } });
    if (!doc || doc.status !== "PENDING") return NextResponse.json({ error: "طلب التحقق لم يعد قيد المراجعة." }, { status: 409 });
    if (body.decision === "approve" && doc.documentExpiresAt && doc.documentExpiresAt <= new Date()) return NextResponse.json({ error: "انتهت صلاحية الوثيقة." }, { status: 400 });
    await prisma.$transaction(async (tx) => {
      await tx.verificationDocument.update({
        where: { id: doc.id },
        data: body.decision === "approve"
          ? { status: "APPROVED", faceMatchPassed: true, livenessPassed: true, reviewedAt: new Date(), reviewedById: auth.id, rejectionReason: null }
          : { status: "REJECTED", reviewedAt: new Date(), reviewedById: auth.id, rejectionReason: body.reason!.trim().slice(0, 1000) },
      });
      await tx.user.update({ where: { id: doc.userId }, data: { isVerified: body.decision === "approve" } });
    });
    return NextResponse.json({ status: body.decision === "approve" ? "APPROVED" : "REJECTED" });
  } catch {
    return NextResponse.json({ error: "تعذّرت معالجة المراجعة." }, { status: 503 });
  }
}



