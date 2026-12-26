"use client";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export async function apiFetch(input: RequestInfo | URL, init: RequestInit = {}) {
  const supabase = createSupabaseBrowserClient();
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) throw new Error("سجّل الدخول للمتابعة.");
  const headers = new Headers(init.headers);
  headers.set("Authorization", "Bearer " + session.access_token);
  if (init.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  return fetch(input, { ...init, headers });
}
