"use client";
import { useState } from "react";
import { Heart } from "lucide-react";
import { apiFetch } from "@/lib/client-api";
export function FavoriteButton({ itemId, initialSaved = false }: { itemId?: string; initialSaved?: boolean }) {
  const [saved, setSaved] = useState(initialSaved);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  return <button type="button" className={"favorite-button " + (saved ? "saved" : "")} aria-label={saved ? "إزالة من المفضلة" : "أضف للمفضلة"} title={notice || undefined} disabled={!itemId || busy} onClick={async (event) => {
    event.preventDefault(); event.stopPropagation();
    if (!itemId) return;
    setBusy(true); setNotice("");
    try {
      const response = saved
        ? await apiFetch("/api/saved-items?itemId=" + encodeURIComponent(itemId), { method: "DELETE" })
        : await apiFetch("/api/saved-items", { method: "POST", body: JSON.stringify({ itemId }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "تعذّر تحديث المفضلة.");
      setSaved(!saved);
    } catch (error) { setNotice(error instanceof Error ? error.message : "سجّل الدخول لحفظ الغرض."); }
    finally { setBusy(false); }
  }}><Heart size={19} fill={saved ? "currentColor" : "none"}/></button>;
}

