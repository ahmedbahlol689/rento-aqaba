"use client";
import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { apiFetch } from "@/lib/client-api";

const choices = [
  ["ACCESS", "الوصول إلى بياناتي"],
  ["CORRECT", "تصحيح بياناتي"],
  ["DELETE", "طلب حذف بياناتي"],
  ["OBJECT", "الاعتراض على معالجة معينة"],
  ["WITHDRAW_CONSENT", "سحب موافقة التحقق"],
  ["COMPLAINT", "شكوى متعلقة بالبيانات"],
] as const;
type PrivacyRequest = { id: string; type: string; status: string; details: string; resolution: string | null; createdAt: string; updatedAt: string };
const labels = Object.fromEntries(choices) as Record<string, string>;
const statuses: Record<string, string> = { OPEN: "جديد", UNDER_REVIEW: "قيد المراجعة", COMPLETED: "تمت المعالجة", REJECTED: "مرفوض مع توضيح" };

export default function PrivacyCenterPage() {
  const [type, setType] = useState<string>(choices[0][0]);
  const [details, setDetails] = useState("");
  const [requests, setRequests] = useState<PrivacyRequest[]>([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  async function load() {
    const response = await apiFetch("/api/privacy-requests");
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "سجّل الدخول لعرض الطلبات.");
    setRequests(result.requests);
  }
  useEffect(() => { void load().catch((cause) => setError(cause instanceof Error ? cause.message : "تعذّر تحميل الطلبات.")); }, []);
  async function submit(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError(""); setNotice("");
    try {
      const response = await apiFetch("/api/privacy-requests", { method: "POST", body: JSON.stringify({ type, details }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "تعذّر تسجيل الطلب.");
      setDetails(""); setNotice("تم تسجيل طلبك. سيظهر تحديثه هنا بعد مراجعته."); await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "تعذّر تسجيل الطلب."); }
    finally { setBusy(false); }
  }
  return <main className="container legal-page" dir="rtl">
    <Link className="text-link" href="/privacy">العودة إلى سياسة الخصوصية</Link>
    <h1>مركز طلبات الخصوصية</h1>
    <p>قدّم طلباً متعلقاً ببياناتك وتابع حالته. يراجع فريق رنتو الطلب يدوياً، وقد يحتاج إلى التحقق من هويتك قبل تنفيذه.</p>
    {error && <p className="auth-error" role="alert">{error}</p>}{notice && <p className="notice" role="status">{notice}</p>}
    <form className="auth-form" onSubmit={submit}>
      <label><span>نوع الطلب</span><select className="sort-select" value={type} onChange={(event) => setType(event.target.value)}>{choices.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
      <label><span>التفاصيل</span><textarea className="sort-select form-description" minLength={8} maxLength={3000} required value={details} onChange={(event) => setDetails(event.target.value)} placeholder="اشرح البيانات أو الإجراء الذي تقصده" /></label>
      <button className="primary-button" disabled={busy}>{busy ? "جارٍ التسجيل…" : "إرسال الطلب"}</button>
    </form>
    <h2>طلباتي</h2>
    {requests.length ? requests.map((request) => <section className="faq-item" key={request.id}>
      <strong>{labels[request.type] || request.type} · {statuses[request.status] || request.status}</strong>
      <p>{request.details}</p>
      {request.resolution && <p>تحديث رنتو: {request.resolution}</p>}
      <small>{new Date(request.createdAt).toLocaleDateString("ar-JO")}</small>
    </section>) : <p>لا توجد طلبات سابقة.</p>}
  </main>;
}
