"use client";
import Link from "next/link";
import { ChangeEvent, useEffect, useState } from "react";
import { ArrowRight, FileCheck2, ShieldCheck, Upload } from "lucide-react";
import { apiFetch } from "@/lib/client-api";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

type DocumentType = "JORDAN_NATIONAL_ID" | "PASSPORT";
type UploadKind = "front" | "back" | "selfie";
type KycStatus = { status: string; rejectionReason?: string | null; documentType?: DocumentType; createdAt?: string } | null;
const labels: Record<UploadKind, string> = { front: "الوجه الأمامي للوثيقة", back: "الوجه الخلفي للهوية", selfie: "صورة شخصية واضحة" };

export default function VerifyPage() {
  const [documentType, setDocumentType] = useState<DocumentType>("JORDAN_NATIONAL_ID");
  const [files, setFiles] = useState<Partial<Record<UploadKind, File>>>({});
  const [expires, setExpires] = useState("");
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [verification, setVerification] = useState<KycStatus>(null);
  const [isVerified, setIsVerified] = useState(false);

  useEffect(() => {
    apiFetch("/api/kyc").then(async (response) => {
      if (response.ok) {
        const data = await response.json();
        setVerification(data.verification);
        setIsVerified(data.isVerified);
      }
    }).catch(() => undefined);
  }, []);

  function choose(kind: UploadKind, event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 8 * 1024 * 1024) {
      setError("استخدم صورة JPG أو PNG أو WebP بحجم لا يتجاوز ٨ ميغابايت.");
      return;
    }
    setError("");
    setFiles((current) => ({ ...current, [kind]: file }));
  }

  async function uploadFile(kind: UploadKind, file: File, attemptId: string) {
    const signed = await apiFetch("/api/kyc/upload-url", { method: "POST", body: JSON.stringify({ kind, attemptId, contentType: file.type }) });
    const upload = await signed.json();
    if (!signed.ok) throw new Error(upload.error || "تعذّر تجهيز الرفع الخاص.");
    const supabase = createSupabaseBrowserClient();
    const { error: uploadError } = await supabase.storage.from(upload.bucket).uploadToSignedUrl(upload.path, upload.token, file, { contentType: file.type, upsert: false });
    if (uploadError) throw new Error("تعذّر رفع " + labels[kind] + ". حاول مرة أخرى.");
    return upload.path as string;
  }

  async function submit() {
    setError(""); setNotice("");
    if (!files.front || !files.selfie || (documentType === "JORDAN_NATIONAL_ID" && !files.back)) {
      setError("أرفق صور الوثيقة المطلوبة والصورة الشخصية.");
      return;
    }
    if (documentType === "PASSPORT" && !expires) {
      setError("تاريخ انتهاء جواز السفر مطلوب.");
      return;
    }
    if (!consent) {
      setError("وافق على معالجة مستنداتك لأغراض التحقق قبل المتابعة.");
      return;
    }
    setBusy(true);
    try {
      const attemptId = crypto.randomUUID();
      setNotice("جارٍ رفع الصور إلى مساحة خاصة مشفّرة…");
      const frontPath = await uploadFile("front", files.front, attemptId);
      const selfiePath = await uploadFile("selfie", files.selfie, attemptId);
      const backPath = files.back ? await uploadFile("back", files.back, attemptId) : undefined;
      setNotice("جارٍ إرسال طلب التحقق للمراجعة…");
      const response = await apiFetch("/api/kyc", {
        method: "POST",
        body: JSON.stringify({ attemptId, documentType, idFrontPath: frontPath, idBackPath: backPath, selfiePath, documentExpiresAt: expires || undefined, consentAccepted: true }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "تعذّر إرسال طلب التحقق.");
      setVerification(result.verification);
      setNotice("وصل طلبك. سنراجع الوثائق ونتحقق من الوجه والحيوية قبل تفعيل الحساب.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "تعذّر إرسال المستندات.");
      setNotice("");
    } finally { setBusy(false); }
  }

  return <div className="container auth-shell" dir="rtl"><div className="auth-card">
    <Link className="auth-back" href="/auth"><ArrowRight size={15}/> الرجوع للحساب</Link>
    <span className="eyebrow"><ShieldCheck size={15}/> التحقق من الهوية</span>
    <h1>وثّق حسابك</h1>
    <p className="auth-intro">ارفع صوراً واضحة. لن يستطيع المستخدمون الآخرون مشاهدة المستندات.</p>
    {isVerified && <p className="auth-message">حسابك موثّق وجاهز.</p>}
    {verification?.status === "PENDING" && <div className="kyc-success"><FileCheck2 size={16}/> طلبك قيد المراجعة. سنحتاج التحقق من الوجه والحيوية قبل تفعيل الحجز.</div>}
    {verification?.status === "REJECTED" && <div className="auth-error">تم رفض الطلب السابق: {verification.rejectionReason || "راجع الصور وحاول مرة أخرى."}</div>}
    {error && <p className="auth-error" role="alert">{error}</p>}
    {notice && <p className="auth-message" role="status">{notice}</p>}
    {!isVerified && verification?.status !== "PENDING" && <div className="auth-form">
      <label><span>نوع الوثيقة</span><select className="sort-select" value={documentType} onChange={(event) => setDocumentType(event.target.value as DocumentType)}><option value="JORDAN_NATIONAL_ID">هوية أردنية</option><option value="PASSPORT">جواز سفر</option></select></label>
      {(["front", ...(documentType === "JORDAN_NATIONAL_ID" ? ["back"] : []), "selfie"] as UploadKind[]).map((kind) => <label key={kind}><span>{labels[kind]}</span><div className="filter-pill upload-pill"><Upload size={15}/>{files[kind]?.name ?? "اختر صورة"}<input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => choose(kind, event)} /></div><small className="upload-help">JPG أو PNG أو WebP، حتى ٨ ميغابايت</small></label>)}
      {documentType === "PASSPORT" && <label><span>تاريخ انتهاء الجواز</span><input className="sort-select" type="date" min={new Date().toISOString().slice(0, 10)} value={expires} onChange={(event) => setExpires(event.target.value)}/></label>}
      <label className="agreement-check"><input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)}/> أوافق على معالجة مستند الهوية وصورتي وبيانات مطابقة الوجه والحيوية لأغراض التحقق، وأفهم من يمكنه الاطلاع عليها وفق <Link href="/privacy">إشعار الخصوصية</Link>.</label>
      <button className="primary-button" disabled={busy || !consent} onClick={submit}>{busy ? "جارٍ الإرسال…" : "إرسال للمراجعة الآمنة"}</button>
    </div>}
    <p className="location-hint">لا ترفع مستنداتك عبر البريد أو المحادثات. تُخزّن الصور في حاوية خاصة ولا تظهر إلا لمراجع مخوّل.</p>
    <Link className="text-link" href="/privacy">تفاصيل الخصوصية</Link>
  </div></div>;
}

