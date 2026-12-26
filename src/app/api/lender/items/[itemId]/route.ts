import { NextResponse } from "next/server";
import { getAuthenticatedProfile } from "@/lib/auth-server";
import { prisma } from "@/lib/prisma";
import { serverConfig } from "@/lib/server-config";

export async function PATCH(request: Request, context: { params: Promise<{ itemId: string }> }) {
  const profile = await getAuthenticatedProfile(request);
  if (!profile) return NextResponse.json({ error: "سجّل الدخول أولاً." }, { status: 401 });
  const { itemId } = await context.params;
  const item = await prisma.item.findUnique({ where: { id: itemId }, select: { id: true, ownerId: true, dailyPrice: true, weeklyPrice: true } });
  if (!item) return NextResponse.json({ error: "الإعلان غير موجود." }, { status: 404 });
  if (item.ownerId !== profile.id && profile.role !== "ADMIN") return NextResponse.json({ error: "غير مصرح لك بتعديل الإعلان." }, { status: 403 });

  let body: { title?: string; description?: string; categorySlug?: string; dailyPrice?: number; weeklyPrice?: number | null; securityDeposit?: number; area?: string; location?: string; rules?: string; images?: unknown; isAvailable?: boolean };
  try { body = await request.json(); } catch { return NextResponse.json({ error: "الطلب غير صالح." }, { status: 400 }); }
  const data: Record<string, unknown> = {};
  if (body.title !== undefined) {
    const title = body.title.trim();
    if (title.length < 4 || title.length > 120) return NextResponse.json({ error: "العنوان يجب أن يكون بين ٤ و١٢٠ حرفاً." }, { status: 400 });
    data.title = title;
  }
  if (body.description !== undefined) {
    const description = body.description.trim();
    if (description.length < 20) return NextResponse.json({ error: "اكتب وصفاً لا يقل عن ٢٠ حرفاً." }, { status: 400 });
    data.description = description;
  }
  if (body.categorySlug !== undefined) {
    const category = await prisma.category.findUnique({ where: { slug: body.categorySlug }, select: { id: true } });
    if (!category) return NextResponse.json({ error: "الفئة غير موجودة." }, { status: 400 });
    data.categoryId = category.id;
  }
  if (body.dailyPrice !== undefined) {
    if (!Number.isFinite(Number(body.dailyPrice)) || Number(body.dailyPrice) <= 0) return NextResponse.json({ error: "السعر اليومي غير صالح." }, { status: 400 });
    data.dailyPrice = Number(body.dailyPrice);
  }
  if (body.securityDeposit !== undefined) {
    if (!Number.isFinite(Number(body.securityDeposit)) || Number(body.securityDeposit) < 0) return NextResponse.json({ error: "التأمين غير صالح." }, { status: 400 });
    data.securityDeposit = Number(body.securityDeposit);
  }
  const effectiveDaily = Number(data.dailyPrice ?? item.dailyPrice);
  const effectiveWeekly = body.weeklyPrice === undefined
    ? (item.weeklyPrice === null ? null : Number(item.weeklyPrice))
    : body.weeklyPrice === null ? null : Number(body.weeklyPrice);
  if (effectiveWeekly !== null && (!Number.isFinite(effectiveWeekly) || effectiveWeekly <= 0 || effectiveWeekly > effectiveDaily * 7)) return NextResponse.json({ error: "السعر الأسبوعي يجب أن يكون موجباً ولا يتجاوز سبعة أيام بالسعر اليومي." }, { status: 400 });
  if (body.weeklyPrice !== undefined) data.weeklyPrice = effectiveWeekly;
  if (body.area !== undefined) data.area = body.area.trim().slice(0, 120);
  if (body.location !== undefined) data.location = body.location.trim().slice(0, 250);
  if (body.rules !== undefined) data.rules = body.rules.trim().slice(0, 5000);
  if (body.isAvailable !== undefined) data.isAvailable = body.isAvailable;
  if (body.images !== undefined) {
    if (!Array.isArray(body.images) || body.images.length < 1 || body.images.length > 8 || body.images.some((raw) => {
      if (typeof raw !== "string") return true;
      try { const url = new URL(raw); return url.protocol !== "https:" || url.hostname !== "res.cloudinary.com" || !url.pathname.startsWith("/" + serverConfig.cloudinary.cloudName + "/image/upload/"); } catch { return true; }
    })) return NextResponse.json({ error: "روابط الصور غير صالحة." }, { status: 400 });
    data.images = body.images;
  }
  if (!Object.keys(data).length) return NextResponse.json({ error: "لا توجد تغييرات." }, { status: 400 });
  try {
    const updated = await prisma.item.update({ where: { id: itemId }, data });
    return NextResponse.json({ item: updated });
  } catch {
    return NextResponse.json({ error: "تعذّر تحديث الإعلان." }, { status: 503 });
  }
}


