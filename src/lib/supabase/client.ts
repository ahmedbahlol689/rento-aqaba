"use client";
import { createClient } from "@supabase/supabase-js";
import { appConfig } from "@/lib/config";
export function createSupabaseBrowserClient() {
  if (!appConfig.supabase.url || !appConfig.supabase.anonKey) {
    throw new Error("أضف NEXT_PUBLIC_SUPABASE_URL وNEXT_PUBLIC_SUPABASE_ANON_KEY في ملف .env.");
  }
  return createClient(appConfig.supabase.url, appConfig.supabase.anonKey);
}