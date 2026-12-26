import "server-only";
import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { appConfig } from "@/lib/config";
import { prisma } from "@/lib/prisma";

export type AuthenticatedProfile = NonNullable<Awaited<ReturnType<typeof prisma.user.findUnique>>>;

export async function getAuthenticatedProfile(request: Request) {
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token || !appConfig.supabase.url || !appConfig.supabase.anonKey) return null;
  const authClient = createClient(appConfig.supabase.url, appConfig.supabase.anonKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data, error } = await authClient.auth.getUser(token);
  const authUser = data.user;
  if (error || !authUser || !authUser.email || !authUser.email_confirmed_at || !authUser.phone_confirmed_at) return null;
  return prisma.user.findUnique({ where: { id: authUser.id } });
}

export async function requireAuthenticatedProfile(request: Request) {
  const profile = await getAuthenticatedProfile(request);
  if (!profile) {
    return { profile: null, response: NextResponse.json({ error: "سجّل الدخول وأكّد البريد ورقم الهاتف أولاً." }, { status: 401 }) };
  }
  return { profile, response: null };
}

export async function requireAdmin(request: Request) {
  const auth = await requireAuthenticatedProfile(request);
  if (auth.response) return auth;
  if (auth.profile?.role !== "ADMIN") {
    return { profile: null, response: NextResponse.json({ error: "هذه العملية متاحة لمسؤولي رنتو فقط." }, { status: 403 }) };
  }
  return auth;
}

