"use client";
import { FormEvent, useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, Mail, Phone, ShieldCheck, UserRound } from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

type Stage = "details" | "email-code" | "phone-code" | "kyc";
type PhoneOtpType = "sms" | "phone_change";
export default function AuthPage() {
  const [stage, setStage] = useState<Stage>("details");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [role, setRole] = useState("BOTH");
  const [emailCode, setEmailCode] = useState("");
  const [phoneCode, setPhoneCode] = useState("");
  const [phoneOtpType, setPhoneOtpType] = useState<PhoneOtpType>("phone_change");
  const [emailUserId, setEmailUserId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [profileSaved, setProfileSaved] = useState(false);

  async function syncProfile() {
    const supabase = createSupabaseBrowserClient();
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) throw new Error("لم يتم إنشاء جلسة دخول صالحة.");
    const response = await fetch("/api/profile/sync", { method: "POST", headers: { Authorization: "Bearer " + session.access_token } });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "تعذّر حفظ ملفك.");
    setProfileSaved(true);
  }

  async function sendEmailCode(event: FormEvent) {
    event.preventDefault(); setError(""); setMessage("");
    if (!/^\+[1-9][0-9]{7,14}$/.test(phone.trim())) { setError("اكتب الهاتف بصيغة دولية، مثل +9627XXXXXXXX."); return; }
    setBusy(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { error: authError } = await supabase.auth.signInWithOtp({
        email: email.trim(),
        options: { data: { full_name: name.trim(), requested_role: role }, shouldCreateUser: true },
      });
      if (authError) throw authError;
      setStage("email-code"); setMessage("أرسلنا رمز تحقق إلى بريدك الإلكتروني.");
    } catch (err) { setError(err instanceof Error ? err.message : "تعذّر إرسال الرمز."); }
    finally { setBusy(false); }
  }

  async function verifyEmailCode(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError(""); setMessage("");
    try {
      const supabase = createSupabaseBrowserClient();
      const { data, error: authError } = await supabase.auth.verifyOtp({ email: email.trim(), token: emailCode.trim(), type: "email" });
      if (authError) throw authError;
      if (!data.user) throw new Error("تعذّر إنشاء جلسة دخول.");
      setEmailUserId(data.user.id);

      if (data.user.phone_confirmed_at) {
        if (data.user.phone !== phone.trim()) throw new Error("هذا البريد مرتبط برقم هاتف آخر. استخدم الرقم المسجل أو تواصل مع الدعم.");
        const { error: smsError } = await supabase.auth.signInWithOtp({ phone: phone.trim(), options: { shouldCreateUser: false } });
        if (smsError) throw smsError;
        setPhoneOtpType("sms");
        setStage("phone-code");
        setMessage("تأكد بريدك. أرسلنا رمز دخول جديداً إلى هاتفك.");
      } else {
        const { error: phoneError } = await supabase.auth.updateUser({
          phone: phone.trim(),
          data: { full_name: name.trim(), requested_role: role },
        });
        if (phoneError) throw phoneError;
        setPhoneOtpType("phone_change");
        setStage("phone-code");
        setMessage("تأكد بريدك. أدخل رمز الرسالة لتأكيد رقم الهاتف.");
      }
    } catch (err) { setError(err instanceof Error ? err.message : "تعذّر تأكيد البريد."); }
    finally { setBusy(false); }
  }

  async function verifyPhoneCode(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError("");
    try {
      const supabase = createSupabaseBrowserClient();
      const { data, error: authError } = await supabase.auth.verifyOtp({ phone: phone.trim(), token: phoneCode.trim(), type: phoneOtpType });
      if (authError) throw authError;
      if (!data.user || data.user.id !== emailUserId) {
        await supabase.auth.signOut();
        throw new Error("لم يتطابق البريد والهاتف مع الحساب نفسه. تواصل مع الدعم للمساعدة.");
      }
      setStage("kyc");
      await syncProfile();
    } catch (err) { setError(err instanceof Error ? err.message : "تعذّر تأكيد الهاتف."); }
    finally { setBusy(false); }
  }

  return <div className="container auth-shell" dir="rtl"><div className="auth-card">
    <Link className="auth-back" href="/"><ArrowRight size={15}/> العودة للرئيسية</Link>
    <span className="eyebrow"><ShieldCheck size={15}/> حساب موثوق في رنتو</span>
    <h1>{stage === "kyc" ? "تأكيد بيانات التواصل" : "أنشئ حسابك أو سجّل الدخول"}</h1>
    <p className="auth-intro">يتطلب الحساب تأكيد البريد الإلكتروني ورقم الهاتف برمز لمرة واحدة.</p>
    <div className="auth-progress"><span className={stage !== "details" ? "done" : "active"}>١ · البيانات</span><span className={stage === "phone-code" || stage === "kyc" ? "done" : ""}>٢ · التحقق</span><span className={stage === "kyc" ? "active" : ""}>٣ · الهوية</span></div>
    {error && <p className="auth-error" role="alert">{error}</p>}
    {message && <p className="auth-message" role="status">{message}</p>}
    {stage === "details" && <form className="auth-form" onSubmit={sendEmailCode}>
      <label><span>الاسم الكامل</span><div className="auth-input"><UserRound size={16}/><input required autoComplete="name" value={name} onChange={e=>setName(e.target.value)} placeholder="كما يظهر في الهوية أو الجواز"/></div></label>
      <label><span>رقم الهاتف مع مفتاح الدولة</span><div className="auth-input"><Phone size={16}/><input required type="tel" dir="ltr" autoComplete="tel" value={phone} onChange={e=>setPhone(e.target.value)} placeholder="+9627XXXXXXXX"/></div></label>
      <label><span>البريد الإلكتروني</span><div className="auth-input"><Mail size={16}/><input required type="email" dir="ltr" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="name@example.com"/></div></label>
      <fieldset className="role-field"><legend>كيف ستستخدم رنتو؟</legend><div className="role-options">{[["RENTER","استئجار"],["LENDER","تأجير أغراضي"],["BOTH","الاثنين"]].map(([value,label])=><button type="button" key={value} className={role===value?"role-option selected":"role-option"} onClick={()=>setRole(value)}>{label}</button>)}</div></fieldset>
      <button className="primary-button" disabled={busy}>{busy?"جارٍ الإرسال…":"أرسل رمز التحقق للبريد"}</button>
    </form>}
    {stage === "email-code" && <form className="auth-form" onSubmit={verifyEmailCode}><label><span>رمز البريد المرسل إلى {email}</span><input className="otp-input" required inputMode="numeric" autoComplete="one-time-code" maxLength={10} value={emailCode} onChange={e=>setEmailCode(e.target.value)}/></label><button className="primary-button" disabled={busy}>{busy?"جارٍ التحقق…":"تأكيد البريد وإرسال رمز الهاتف"}</button></form>}
    {stage === "phone-code" && <form className="auth-form" onSubmit={verifyPhoneCode}><label><span>رمز الرسالة المرسل إلى {phone}</span><input className="otp-input" required inputMode="numeric" autoComplete="one-time-code" maxLength={10} value={phoneCode} onChange={e=>setPhoneCode(e.target.value)}/></label><button className="primary-button" disabled={busy}>{busy?"جارٍ التحقق…":"تأكيد الهاتف وتسجيل الدخول"}</button></form>}
    {stage === "kyc" && <div className="kyc-next"><div className="kyc-success"><Check size={17}/> تم تأكيد البريد ورقم الهاتف{profileSaved?" وحفظ ملف الحساب":""}</div><h2>باقي التحقق من الهوية</h2><p>ارفع وثيقة هوية أردنية أو جواز سفر وصورة شخصية. يراجعها مسؤول مخوّل، مع تحقق مباشر من الوجه والحيوية قبل السماح بالحجز.</p>{!profileSaved&&<button className="small-action retry-sync" disabled={busy} onClick={async()=>{setBusy(true);setError("");try{await syncProfile()}catch(err){setError(err instanceof Error?err.message:"تعذّر حفظ ملفك.")}finally{setBusy(false)}}}>{busy?"جارٍ الحفظ…":"إعادة محاولة حفظ الملف"}</button>}<div className="kyc-document-options"><span>هوية أردنية</span><span>جواز سفر ساري</span><span>مطابقة الوجه والحيوية</span></div><p className="location-hint">سيُطلب إذن الموقع عند الحجز، وتُراجع إشارات VPN أو الموقع غير المعتاد. لا يمكن لأي فحص IP ضمان كشف كل وسائل التحايل.</p><Link className="primary-button verify-link" href="/verify">ابدأ رفع مستندات التحقق</Link><Link className="text-link" href="/faq">اقرأ قواعد الأمان</Link></div>}
  </div><p className="auth-footnote">بإنشاء الحساب، توافق على <Link href="/terms">الشروط</Link> و<Link href="/privacy">سياسة الخصوصية</Link>.</p></div>;
}
