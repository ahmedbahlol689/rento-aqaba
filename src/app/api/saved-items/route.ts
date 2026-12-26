import { NextResponse } from "next/server";
import { getAuthenticatedProfile } from "@/lib/auth-server";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request) {
  const profile = await getAuthenticatedProfile(request);
  if (!profile) return NextResponse.json({ error: "سجّل الدخول أولاً." }, { status: 401 });
  const saved = await prisma.savedItem.findMany({
    where: { userId: profile.id },
    include: { item: { include: { category: true, owner: { select: { name: true, avatarUrl: true, isVerified: true } } } } },
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json({ items: saved.map((entry) => entry.item) });
}

export async function POST(request: Request) {
  const profile = await getAuthenticatedProfile(request);
  if (!profile) return NextResponse.json({ error: "سجّل الدخول أولاً." }, { status: 401 });
  let body: { itemId?: string };
  try { body = await request.json(); } catch { return NextResponse.json({ error: "الطلب غير صالح." }, { status: 400 }); }
  if (!body.itemId) return NextResponse.json({ error: "حدد الإعلان." }, { status: 400 });
  try {
    await prisma.savedItem.upsert({ where: { userId_itemId: { userId: profile.id, itemId: body.itemId } }, create: { userId: profile.id, itemId: body.itemId }, update: {} });
    return NextResponse.json({ saved: true }, { status: 201 });
  } catch { return NextResponse.json({ error: "تعذّر حفظ الإعلان." }, { status: 404 }); }
}

export async function DELETE(request: Request) {
  const profile = await getAuthenticatedProfile(request);
  if (!profile) return NextResponse.json({ error: "سجّل الدخول أولاً." }, { status: 401 });
  const url = new URL(request.url);
  const itemId = url.searchParams.get("itemId");
  if (!itemId) return NextResponse.json({ error: "حدد الإعلان." }, { status: 400 });
  await prisma.savedItem.deleteMany({ where: { userId: profile.id, itemId } });
  return NextResponse.json({ saved: false });
}
