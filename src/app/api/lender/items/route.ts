import { NextResponse } from "next/server";
import { getAuthenticatedProfile } from "@/lib/auth-server";
import { prisma } from "@/lib/prisma";
import { serverConfig } from "@/lib/server-config";

function validImages(images: unknown) {
  if (!Array.isArray(images) || images.length < 1 || images.length > 8) return false;
  return images.every((value) => {
    if (typeof value !== "string") return false;
    try {
      const url = new URL(value);
      return url.protocol === "https:" && url.hostname === "res.cloudinary.com" &&
        Boolean(serverConfig.cloudinary.cloudName) &&
        url.pathname.startsWith("/" + serverConfig.cloudinary.cloudName + "/image/upload/");
    } catch { return false; }
  });
}
function slugify(title: string) {
  const slug = title.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "").slice(0, 54);
  return slug || "item";
}
function canManage(role: string) { return ["LENDER", "BOTH", "ADMIN"].includes(role); }
function hasVerifiedId(id: string) {
  return prisma.verificationDocument.findFirst({
    where: { userId: id, status: "APPROVED", faceMatchPassed: true, livenessPassed: true, OR: [{ documentExpiresAt: null }, { documentExpiresAt: { gt: new Date() } }] },
    select: { id: true },
  });
}

export async function GET(request: Request) {
  const profile = await getAuthenticatedProfile(request);
  if (!profile) return NextResponse.json({ error: "سجّل الدخول أولاً." }, { status: 401 });
  const items = await prisma.item.findMany({
    where: { ownerId: profile.id },
    include: { category: { select: { nameAr: true, slug: true } }, _count: { select: { bookings: true } } },
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json({ items });
}

export async function POST(request: Request) {
  const profile = await getAuthenticatedProfile(request);
  if (!profile) return NextResponse.json({ error: "سجّل الدخول أولاً." }, { status: 401 });
  if (!canManage(profile.role)) return NextResponse.json({ error: "حوّل نوع الحساب إلى مؤجر من إعدادات الحساب أولاً." }, { status: 403 });
  if (!profile.isVerified || !(await hasVerifiedId(profile.id))) return NextResponse.json({ error: "تحقق من الهوية والوجه والحيوية قبل نشر إعلان." }, { status: 403 });
  let body: { title?: string; description?: string; categorySlug?: string; dailyPrice?: number; weeklyPrice?: number | null; securityDeposit?: number; area?: string; location?: string; rules?: string; images?: unknown };
  try { body = await request.json(); } catch { return NextResponse.json({ error: "الطلب غير صالح." }, { status: 400 }); }
  const title = body.title?.trim() ?? "";
  const description = body.description?.trim() ?? "";
  const area = body.area?.trim() ?? "";
  const dailyPrice = Number(body.dailyPrice);
  const deposit = Number(body.securityDeposit ?? 0);
  const weeklyPrice = body.weeklyPrice === undefined || body.weeklyPrice === null || body.weeklyPrice === 0 ? null : Number(body.weeklyPrice);
  if (title.length < 4 || title.length > 120 || description.length < 20 || area.length < 2 ||
      !Number.isFinite(dailyPrice) || dailyPrice <= 0 || dailyPrice > 50000 ||
      !Number.isFinite(deposit) || deposit < 0 || deposit > 500000 ||
      (weeklyPrice !== null && (!Number.isFinite(weeklyPrice) || weeklyPrice <= 0 || weeklyPrice > dailyPrice * 7)) ||
      !body.categorySlug || !validImages(body.images)) {
    return NextResponse.json({ error: "أكمل العنوان والوصف والفئة والمنطقة والسعر، وارفع صورة Cloudinary واحدة على الأقل." }, { status: 400 });
  }

  const category = await prisma.category.findUnique({ where: { slug: body.categorySlug } });
  if (!category) return NextResponse.json({ error: "الفئة غير موجودة. أضف الفئات إلى قاعدة البيانات أولاً." }, { status: 400 });
  const slug = slugify(title) + "-" + crypto.randomUUID().slice(0, 8);
  try {
    const item = await prisma.item.create({
      data: {
        ownerId: profile.id,
        title,
        slug,
        description,
        categoryId: category.id,
        dailyPrice,
        weeklyPrice,
        securityDeposit: deposit,
        area,
        location: body.location?.trim().slice(0, 250),
        rules: body.rules?.trim().slice(0, 5000),
        images: body.images as string[],
        isAvailable: true,
        isApproved: false,
        approvalStatus: "PENDING",
      },
      include: { category: { select: { nameAr: true, slug: true } } },
    });
    return NextResponse.json({ item }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "تعذّر حفظ الإعلان." }, { status: 503 });
  }
}


