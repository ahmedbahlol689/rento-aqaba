import "server-only";
import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { appConfig } from "@/lib/config";
import { prisma } from "@/lib/prisma";

export async function POST(request: Request) {
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token || !appConfig.supabase.url || !appConfig.supabase.anonKey) {
    return NextResponse.json({ error: "جلسة الدخول أو إعداد Supabase غير متاح." }, { status: 401 });
  }
  const authClient = createClient(appConfig.supabase.url, appConfig.supabase.anonKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data, error } = await authClient.auth.getUser(token);
  const authUser = data.user;
  if (error || !authUser || !authUser.email_confirmed_at || !authUser.phone_confirmed_at) {
    return NextResponse.json({ error: "يلزم تأكيد البريد ورقم الهاتف أولاً." }, { status: 403 });
  }
  const accountEmail = authUser.email?.trim();
  if (!accountEmail) return NextResponse.json({ error: "البريد المؤكد مطلوب لإكمال التسجيل." }, { status: 403 });
  const metadata = authUser.user_metadata ?? {};
  const requestedRole = metadata.requested_role;
  const role: "RENTER" | "LENDER" | "BOTH" = requestedRole === "RENTER" || requestedRole === "LENDER" || requestedRole === "BOTH" ? requestedRole : "BOTH";
  const name = typeof metadata.full_name === "string" && metadata.full_name.trim() ? metadata.full_name.trim() : (accountEmail || authUser.phone || "مستخدم رنتو");
  try {
    const existing = await prisma.user.findUnique({ where: { id: authUser.id }, select: { role: true } });
    const profile = await prisma.user.upsert({
      where: { id: authUser.id },
      update: { name, email: accountEmail, phone: authUser.phone, emailVerified: true, phoneVerified: true, role: existing?.role === "ADMIN" ? "ADMIN" : role },
      create: { id: authUser.id, name, email: accountEmail, phone: authUser.phone, emailVerified: true, phoneVerified: true, role },
      select: { id: true, name: true, email: true, phone: true, role: true, isVerified: true },
    });
    return NextResponse.json({ profile, identityStatus: "PENDING" }, { status: 200 });
  } catch {
    return NextResponse.json({ error: "تعذّر حفظ ملف المستخدم. تأكد من إعداد قاعدة البيانات وتشغيل ترحيلات Prisma." }, { status: 503 });
  }
}

