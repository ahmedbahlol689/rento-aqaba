import { NextResponse } from "next/server";
import { getAuthenticatedProfile } from "@/lib/auth-server";
import { prisma } from "@/lib/prisma";
import { getPrivateIdentityStorage } from "@/lib/supabase/admin";

type Submission = {
  attemptId?: string;
  documentType?: "JORDAN_NATIONAL_ID" | "PASSPORT";
  idFrontPath?: string;
  idBackPath?: string;
  selfiePath?: string;
  documentExpiresAt?: string;
  consentAccepted?: boolean;
};

export async function GET(request: Request) {
  const profile = await getAuthenticatedProfile(request);
  if (!profile) return NextResponse.json({ error: "سجّل الدخول أولاً." }, { status: 401 });
  const latest = await prisma.verificationDocument.findFirst({
    where: { userId: profile.id },
    orderBy: { createdAt: "desc" },
    select: { status: true, documentType: true, documentExpiresAt: true, rejectionReason: true, createdAt: true },
  });
  return NextResponse.json({ isVerified: profile.isVerified, verification: latest });
}

export async function POST(request: Request) {
  const profile = await getAuthenticatedProfile(request);
  if (!profile) return NextResponse.json({ error: "سجّل الدخول وأكّد بيانات التواصل أولاً." }, { status: 401 });
  if (profile.isVerified) return NextResponse.json({ error: "حسابك موثّق بالفعل." }, { status: 409 });

  let body: Submission;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "الطلب غير صالح." }, { status: 400 }); }
  const attemptId = body.attemptId ?? "";
  const type = body.documentType;
  if (!/^[0-9a-f-]{36}$/i.test(attemptId) || (type !== "JORDAN_NATIONAL_ID" && type !== "PASSPORT")) {
    return NextResponse.json({ error: "اختر نوع وثيقة صالحاً." }, { status: 400 });
  }
  if (body.consentAccepted !== true) return NextResponse.json({ error: "الموافقة على إشعار الخصوصية مطلوبة قبل معالجة مستندات التحقق." }, { status: 400 });
  const root = profile.id + "/" + attemptId + "/";
  const paths = [body.idFrontPath, body.selfiePath, ...(type === "JORDAN_NATIONAL_ID" ? [body.idBackPath] : [])];
  if (paths.some((path) => typeof path !== "string" || !path.startsWith(root) || !path.match(/\.(jpg|png|webp)$/i)) ||
      !body.idFrontPath?.startsWith(root + "front.") || !body.selfiePath?.startsWith(root + "selfie.") ||
      (type === "JORDAN_NATIONAL_ID" && !body.idBackPath?.startsWith(root + "back."))) {
    return NextResponse.json({ error: "ارفع صورة الوجه الأمامي، وصورة الخلفية للهوية الأردنية، وصورة شخصية." }, { status: 400 });
  }

  let expiration: Date | null = null;
  if (body.documentExpiresAt) {
    expiration = new Date(body.documentExpiresAt + "T23:59:59.999Z");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(body.documentExpiresAt) || Number.isNaN(expiration.getTime()) || expiration <= new Date()) {
      return NextResponse.json({ error: "يجب أن تكون الوثيقة سارية بتاريخ مستقبلي." }, { status: 400 });
    }
  }
  if (type === "PASSPORT" && !expiration) {
    return NextResponse.json({ error: "تاريخ انتهاء جواز السفر مطلوب." }, { status: 400 });
  }

  try {
    const storage = await getPrivateIdentityStorage();
    const folder = profile.id + "/" + attemptId;
    const { data: files, error: listError } = await storage.list(folder);
    const names = new Set((files ?? []).map((file) => file.name));
    const filename = (path: string) => path.slice(root.length);
    if (listError || !names.has(filename(body.idFrontPath!)) ||
        !names.has(filename(body.selfiePath!)) ||
        (body.idBackPath && !names.has(filename(body.idBackPath)))) {
      return NextResponse.json({ error: "لم يكتمل رفع جميع الصور. أعد الرفع ثم أرسل الطلب." }, { status: 400 });
    }

    const verification = await prisma.$transaction(async (tx) => {
      await tx.verificationDocument.deleteMany({ where: { userId: profile.id, status: "PENDING" } });
      return tx.verificationDocument.create({
        data: {
          userId: profile.id,
          documentType: type,
          idFrontPath: body.idFrontPath!,
          idBackPath: type === "JORDAN_NATIONAL_ID" ? body.idBackPath : null,
          selfiePath: body.selfiePath!,
          documentExpiresAt: expiration,
          consentAt: new Date(),
          privacyNoticeVersion: "rento-privacy-2026-10-v1",
          status: "PENDING",
        },
        select: { id: true, status: true, createdAt: true },
      });
    });
    return NextResponse.json({ verification }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "تعذّر حفظ طلب التحقق. تأكد من تشغيل ترحيلات قاعدة البيانات والتخزين الخاص." }, { status: 503 });
  }
}






