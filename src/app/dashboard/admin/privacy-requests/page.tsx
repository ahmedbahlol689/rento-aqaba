"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { apiFetch } from "@/lib/client-api";

type PrivacyRequest = { id: string; type: string; status: string; details: string; resolution: string | null; createdAt: string; user: { name: string; email: string; phone: string | null } };
const types: Record<string, string> = { ACCESS: "الوصول", CORRECT: "تصحيح", DELETE: "حذف", OBJECT: "اعتراض", WITHDRAW_CONSENT: "سحب موافقة", COMPLAINT: "شكوى" };
export default function AdminPrivacyRequestsPage() {
  const [requests, setRequests] = useState<PrivacyRequest[]>([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  async function load() {
    const response = await apiFetch("/api/admin/privacy-requests"); const data = await response.json();
    if (!response.ok) throw new Error(data.error || "تعذّر تحميل طلبات الخصوصية.");
    setRequests(data.requests);
  }
  useEffect(() => { void load().catch((cause) => setError(cause instanceof Error ? cause.message : "تعذّر تحميل البيانات.")); }, []);
  async function decide(record: PrivacyRequest, decision: "UNDER_REVIEW" | "COMPLETED" | "REJECTED") {
    const resolution = window.prompt(decision === "UNDER_REVIEW" ? "ملاحظة للمراجعة" : "اكتب الإجراء الذي نفذته أو سبب الرفض:") || "";
    if (resolution.trim().length < 8) { setError("اكتب ملاحظة لا تقل عن ٨ أحرف."); return; }
    setError("");
    const response = await apiFetch("/api/admin/privacy-requests", { method: "PATCH", body: JSON.stringify({ requestId: record.id, decision, resolution }) });
    const data = await response.json();
    if (!response.ok) { setError(data.error || "تعذّرت معالجة الطلب."); return; }
    setNotice("تم تحديث الطلب."); await load();
  }
  return <main className="container dashboard-shell" dir="rtl">
    <div className="dashboard-head"><div><h1>طلبات الخصوصية</h1><p>راجع طلبات الوصول والتصحيح والحذف والاعتراض.</p></div><Link className="text-link" href="/dashboard/admin">العودة إلى لوحة الإدارة</Link></div>
    {error && <p className="auth-error" role="alert">{error}</p>}{notice && <p className="notice" role="status">{notice}</p>}
    {!requests.length && <div className="dash-panel">لا توجد طلبات مفتوحة.</div>}
    {requests.map((request) => <section className="admin-review-card" key={request.id}>
      <h2>{types[request.type] || request.type} · {request.user.name}</h2>
      <p>{request.user.email} · {request.user.phone || "لا يوجد هاتف"} · {new Date(request.createdAt).toLocaleString("ar-JO")}</p>
      <p>{request.details}</p>
      {request.resolution && <p>الملاحظة السابقة: {request.resolution}</p>}
      <div className="row-actions"><button className="small-action" onClick={() => void decide(request, "UNDER_REVIEW")}>بدء المراجعة</button><button className="small-action approve" onClick={() => void decide(request, "COMPLETED")}>تسجيل المعالجة</button><button className="small-action" onClick={() => void decide(request, "REJECTED")}>رفض مع سبب</button></div>
    </section>)}
  </main>;
}
