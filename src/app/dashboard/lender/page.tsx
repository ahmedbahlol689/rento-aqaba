"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpLeft, Box, CalendarCheck, CircleDollarSign, Plus, TrendingUp, Upload } from "lucide-react";
import { categories, formatJod } from "@/lib/data";
import { uploadListingImage } from "@/lib/integrations";
import { apiFetch } from "@/lib/client-api";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

type Item = { id: string; title: string; slug: string; dailyPrice: string | number; weeklyPrice: string | number | null; securityDeposit: string | number; isAvailable: boolean; approvalStatus: string; images: string[]; createdAt: string };
type Booking = { id: string; status: string; locationReviewStatus?: string; startDate: string; endDate: string; totalPrice: string | number; itemFee: string | number; serviceFee: string | number; item: { ownerId: string; title: string }; renter: { name: string; isVerified: boolean } };
type Form = { title: string; description: string; categorySlug: string; dailyPrice: string; weeklyPrice: string; securityDeposit: string; area: string; rules: string };
const emptyForm: Form = { title: "", description: "", categorySlug: "", dailyPrice: "", weeklyPrice: "", securityDeposit: "0", area: "وسط البلد", rules: "" };
const statusText: Record<string,string> = { PENDING:"بانتظار مراجعة الإدارة", APPROVED:"معتمد", REJECTED:"مرفوض", PENDING_APPROVAL:"بانتظار ردك", APPROVED_BOOKING:"مقبول", PAID:"مدفوع", ACTIVE:"نشط", COMPLETED:"مكتمل", CANCELLED:"ملغي" };

export default function LenderDashboard() {
  const [tab,setTab]=useState("نظرة عامة");
  const [notice,setNotice]=useState("");
  const [error,setError]=useState("");
  const [busy,setBusy]=useState(false);
  const [items,setItems]=useState<Item[]>([]);
  const [bookings,setBookings]=useState<Booking[]>([]);
  const [form,setForm]=useState<Form>(emptyForm);
  const [photos,setPhotos]=useState<string[]>([]);
  const [loading,setLoading]=useState(true);

  async function load() {
    setLoading(true); setError("");
    try {
      const [itemsRes, bookingsRes] = await Promise.all([apiFetch("/api/lender/items"), apiFetch("/api/bookings?scope=owner")]);
      const itemsData=await itemsRes.json();const bookingsData=await bookingsRes.json();
      if(!itemsRes.ok)throw new Error(itemsData.error||"تعذّر تحميل إعلاناتك.");
      if(!bookingsRes.ok)throw new Error(bookingsData.error||"تعذّر تحميل الحجوزات.");
      setItems(itemsData.items);setBookings(bookingsData.bookings);
    } catch(err) { setError(err instanceof Error?err.message:"سجّل الدخول لعرض لوحة المؤجر."); }
    finally { setLoading(false); }
  }
  useEffect(()=>{void load()},[]);

  async function createItem() {
    setBusy(true);setError("");setNotice("");
    try {
      const response=await apiFetch("/api/lender/items",{method:"POST",body:JSON.stringify({...form,dailyPrice:Number(form.dailyPrice),weeklyPrice:form.weeklyPrice?Number(form.weeklyPrice):null,securityDeposit:Number(form.securityDeposit),images:photos})});
      const result=await response.json();if(!response.ok)throw new Error(result.error||"تعذّر إنشاء الإعلان.");
      setForm(emptyForm);setPhotos([]);setNotice("تم إرسال الإعلان لمراجعة الإدارة قبل نشره.");setTab("أغراضي");await load();
    } catch(err){setError(err instanceof Error?err.message:"تعذّر إنشاء الإعلان.");}
    finally{setBusy(false);}
  }
  async function toggleAvailability(item:Item) {
    setError("");setNotice("");
    try {
      const response=await apiFetch("/api/lender/items/"+item.id,{method:"PATCH",body:JSON.stringify({isAvailable:!item.isAvailable})});
      const result=await response.json();if(!response.ok)throw new Error(result.error||"تعذّر تغيير حالة الإعلان.");
      setNotice(item.isAvailable?"تم إيقاف الإعلان مؤقتاً.":"تم تفعيل الإعلان.");await load();
    }catch(err){setError(err instanceof Error?err.message:"تعذّر تحديث الإعلان.");}
  }
  async function editItem(item:Item) {
    const title=window.prompt("عدّل عنوان الإعلان",item.title);if(!title)return;const priceValue=window.prompt("السعر اليومي بالدينار الأردني",String(item.dailyPrice));if(priceValue===null)return;const price=Number(priceValue);if(!Number.isFinite(price)||price<=0){setError("أدخل سعراً يومياً صالحاً.");return;}
    setError("");
    try {
      const response=await apiFetch("/api/lender/items/"+item.id,{method:"PATCH",body:JSON.stringify({title,dailyPrice:price})});
      const result=await response.json();if(!response.ok)throw new Error(result.error||"تعذّر تعديل الإعلان.");
      setNotice("تم حفظ التعديل.");await load();
    }catch(err){setError(err instanceof Error?err.message:"تعذّر تعديل الإعلان.");}
  }
  async function decide(booking:Booking,action:"approve"|"reject") {
    setError("");setNotice("");
    try {
      const response=await apiFetch("/api/bookings/"+booking.id,{method:"PATCH",body:JSON.stringify({action})});
      const result=await response.json();if(!response.ok)throw new Error(result.error||"تعذّر تحديث الحجز.");
      setNotice(action==="approve"?"تمت الموافقة. ينتظر المستأجر إتمام الدفع.":"تم رفض طلب الحجز.");await load();
    }catch(err){setError(err instanceof Error?err.message:"تعذّر تحديث الحجز.");}
  }
  async function uploadEvidence(booking:Booking,type:"PICKUP"|"RETURN",file?:File) {
    if(!file)return;
    setError("");
    try {
      if(!["image/jpeg","image/png","image/webp"].includes(file.type)||file.size>8*1024*1024)throw new Error("اختر صورة حتى ٨ ميغابايت.");
      const attemptId=crypto.randomUUID();
      const signed=await apiFetch("/api/bookings/"+booking.id+"/evidence/upload-url",{method:"POST",body:JSON.stringify({kind:type,attemptId,contentType:file.type})});
      const data=await signed.json();if(!signed.ok)throw new Error(data.error||"تعذّر تجهيز الرفع.");
      const supabase=createSupabaseBrowserClient();
      const upload=await supabase.storage.from(data.bucket).uploadToSignedUrl(data.path,data.token,file,{contentType:file.type,upsert:false});
      if(upload.error)throw new Error("تعذّر رفع الصورة.");
      const recorded=await apiFetch("/api/bookings/"+booking.id+"/evidence",{method:"POST",body:JSON.stringify({path:data.path,kind:type})});
      const result=await recorded.json();if(!recorded.ok)throw new Error(result.error||"تعذّر تسجيل الصورة.");
      setNotice("تم حفظ صورة التسليم في مساحة خاصة.");await load();
    } catch(err) { setError(err instanceof Error?err.message:"تعذّر رفع الصورة."); }
  }
  async function confirmPickup(booking:Booking) {
    const code=window.prompt("أدخل رمز الاستلام الذي يقدمه المستأجر:")||"";
    if(!code)return;
    try {
      const response=await apiFetch("/api/bookings/"+booking.id+"/handover",{method:"POST",body:JSON.stringify({action:"confirm-pickup",code})});
      const result=await response.json();if(!response.ok)throw new Error(result.error||"تعذّر تأكيد الاستلام.");
      setNotice("بدأ الإيجار.");await load();
    } catch(err) { setError(err instanceof Error?err.message:"تعذّر تأكيد الاستلام."); }
  }
  async function completeBooking(booking:Booking) {
    try {
      const response=await apiFetch("/api/bookings/"+booking.id+"/complete",{method:"POST",body:"{}"});
      const result=await response.json();if(!response.ok)throw new Error(result.error||"تعذّر إكمال الحجز.");
      setNotice("اكتمل الحجز بعد توثيق الطرفين للإعادة.");await load();
    } catch(err) { setError(err instanceof Error?err.message:"تعذّر إكمال الحجز."); }
  }
  async function openDispute(booking:Booking) {
    const reason=window.prompt("اشرح المشكلة التي تحتاج تدخل فريق رنتو:")||"";
    if(reason.trim().length<8){setError("اكتب وصفاً واضحاً لا يقل عن ٨ أحرف.");return;}
    try {
      const response=await apiFetch("/api/bookings/"+booking.id+"/disputes",{method:"POST",body:JSON.stringify({reason})});
      const result=await response.json();if(!response.ok)throw new Error(result.error||"تعذّر فتح النزاع.");
      setNotice("تم إرسال النزاع لفريق رنتو.");await load();
    } catch(err) { setError(err instanceof Error?err.message:"تعذّر فتح النزاع."); }
  }
  async function addPhoto(file?:File) {
    if(!file)return;
    setError("");
    try { const result=await uploadListingImage(file);if(result.mock)throw new Error("اربط Cloudinary أولاً لرفع صور الإعلانات.");setPhotos((current)=>[...current,result.url].slice(0,8));setNotice("تم رفع الصورة."); }
    catch(err){setError(err instanceof Error?err.message:"تعذّر رفع الصورة.");}
  }

  const pending=bookings.filter(b=>b.status==="PENDING_APPROVAL");
  const revenue=bookings.filter(b=>["PAID","ACTIVE","COMPLETED"].includes(b.status)).reduce((sum,b)=>sum+(Number(b.itemFee)-Number(b.serviceFee)),0);
  return <div className="container dashboard-shell" dir="rtl"><div className="dashboard-head"><div><h1>لوحة المؤجر</h1><p>أدر إعلاناتك وطلبات الحجز من مكان واحد.</p></div><button className="small-action payout-action" disabled title="تفعيل السحب يتطلب ربط مزود دفع والتحقق من حساب التحويل">طلب سحب الأرباح · غير مفعّل</button><button className="new-listing-button" onClick={()=>{setTab("إضافة غرض");setNotice("");setError("")}}><Plus size={15}/> أضف غرضاً</button></div>
  <div className="dashboard-tabs">{["نظرة عامة","أغراضي","طلبات الحجز","إضافة غرض"].map(t=><button key={t} onClick={()=>setTab(t)} className={"dashboard-tab "+(tab===t?"active":"")}>{t}</button>)}</div>
  {error&&<p className="auth-error" role="alert">{error}</p>}{notice&&<p className="notice" role="status">{notice}</p>}
  {loading?<div className="dash-panel">جارٍ تحميل بيانات حسابك…</div>:tab==="إضافة غرض"?<div className="dash-panel listing-form"><h2>أضف غرضاً للتأجير</h2><p>سيظهر الإعلان بعد مراجعة الإدارة.</p><div className="form-grid"><input className="sort-select" placeholder="اسم الغرض" value={form.title} onChange={e=>setForm({...form,title:e.target.value})}/><select className="sort-select" value={form.categorySlug} onChange={e=>setForm({...form,categorySlug:e.target.value})}><option value="">اختر الفئة</option>{categories.map(c=><option key={c.slug} value={c.slug}>{c.name}</option>)}</select><input className="sort-select" placeholder="السعر اليومي (د.أ)" type="number" min="0.01" step="0.01" value={form.dailyPrice} onChange={e=>setForm({...form,dailyPrice:e.target.value})}/><input className="sort-select" placeholder="السعر الأسبوعي (اختياري)" type="number" min="0" step="0.01" value={form.weeklyPrice} onChange={e=>setForm({...form,weeklyPrice:e.target.value})}/><input className="sort-select" placeholder="مبلغ التأمين (د.أ)" type="number" min="0" step="0.01" value={form.securityDeposit} onChange={e=>setForm({...form,securityDeposit:e.target.value})}/><input className="sort-select" placeholder="المنطقة في العقبة" value={form.area} onChange={e=>setForm({...form,area:e.target.value})}/></div><textarea className="sort-select form-description" placeholder="وصف الغرض (٢٠ حرفاً على الأقل)" value={form.description} onChange={e=>setForm({...form,description:e.target.value})}/><textarea className="sort-select form-description" placeholder="قواعد الاستئجار" value={form.rules} onChange={e=>setForm({...form,rules:e.target.value})}/><label className="filter-pill upload-pill"><Upload size={14}/>أضف صوراً ({photos.length}/٨)<input type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={e=>{void addPhoto(e.target.files?.[0]);e.currentTarget.value=""}}/></label><div className="saved-grid">{photos.map((photo,i)=><img key={photo} className="photo-preview" src={photo} alt={"صورة الإعلان "+(i+1)}/>)}</div><button className="primary-button save-draft" disabled={busy} onClick={createItem}>{busy?"جارٍ الإرسال…":"إرسال الإعلان للمراجعة"}</button></div>
  :<><div className="stats-grid"><div className="stat-card"><div className="stat-label"><span>أغراضي</span><Box size={15}/></div><strong>{items.length}</strong><span className="stat-change">{items.filter(i=>i.approvalStatus==="APPROVED"&&i.isAvailable).length} إعلان متاح</span></div><div className="stat-card"><div className="stat-label"><span>طلبات تنتظر الرد</span><CalendarCheck size={15}/></div><strong>{pending.length}</strong><span className="stat-change">راجع طلبات المستأجرين</span></div><div className="stat-card"><div className="stat-label"><span>مستحقات المؤجر التقديرية</span><CircleDollarSign size={15}/></div><strong>{formatJod(revenue)}</strong><span className="stat-change">بعد عمولة رنتو وقبل التسوية</span></div><div className="stat-card"><div className="stat-label"><span>مراجعات</span><TrendingUp size={15}/></div><strong>—</strong><span className="stat-change">ستظهر بعد انتهاء الحجوزات</span></div></div>
  {tab!=="طلبات الحجز"&&<div className="dash-panel"><div className="dash-panel-head"><h2>أغراضي</h2><Link href="/explore">عرض صفحة الاستكشاف <ArrowUpLeft size={12}/></Link></div><div className="data-row header-row"><span>الغرض</span><span>السعر / يوم</span><span>الحالة</span><span>تاريخ الإضافة</span><span>إجراءات</span></div>{items.map(item=><div className="data-row" key={item.id}><span className="data-title"><img src={item.images[0]} alt=""/>{item.title}</span><span>{formatJod(Number(item.dailyPrice))}</span><span><i className={"status-badge "+(item.approvalStatus==="APPROVED"?"ok":"")}>{statusText[item.approvalStatus]||item.approvalStatus}{item.approvalStatus==="APPROVED"?(item.isAvailable?" · متاح":" · متوقف"):""}</i></span><span>{new Date(item.createdAt).toLocaleDateString("ar-JO")}</span><span className="row-actions"><button className="small-action" onClick={()=>void editItem(item)}>تعديل</button><button className="small-action" disabled={item.approvalStatus!=="APPROVED"} onClick={()=>void toggleAvailability(item)}>{item.isAvailable?"إيقاف":"تفعيل"}</button></span></div>)}{!items.length&&<p>لا توجد إعلانات بعد.</p>}</div>}
  {(tab==="طلبات الحجز"||tab==="نظرة عامة")&&<div className="dash-panel"><div className="dash-panel-head"><h2>طلبات الحجز</h2><button className="small-action" onClick={()=>setTab("طلبات الحجز")}>عرض الكل</button></div><div className="data-row header-row"><span>المستأجر · الغرض</span><span>الفترة</span><span>الإجمالي</span><span>الحالة</span><span>إجراءات</span></div>{bookings.map(booking=><div className="data-row" key={booking.id}><span className="data-title">{booking.renter.name} · {booking.item.title}</span><span>{new Date(booking.startDate).toLocaleDateString("ar-JO")} – {new Date(booking.endDate).toLocaleDateString("ar-JO")}</span><span>{formatJod(Number(booking.totalPrice))}</span><span><i className="status-badge">{booking.locationReviewStatus==="PENDING"?"بانتظار مراجعة الموقع":statusText[booking.status]||booking.status}</i></span><span className="row-actions">{booking.status==="PENDING_APPROVAL"&&booking.locationReviewStatus!=="PENDING"?<><button className="small-action approve" onClick={()=>void decide(booking,"approve")}>قبول</button><button className="small-action" onClick={()=>void decide(booking,"reject")}>رفض</button></>:booking.status==="PAID"?<><label className="small-action upload-handover">صورة الاستلام<input type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={e=>{void uploadEvidence(booking,"PICKUP",e.target.files?.[0]);e.currentTarget.value=""}}/></label><button className="small-action approve" onClick={()=>void confirmPickup(booking)}>تأكيد الاستلام</button></>:booking.status==="ACTIVE"?<><label className="small-action upload-handover">صورة الإعادة<input type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={e=>{void uploadEvidence(booking,"RETURN",e.target.files?.[0]);e.currentTarget.value=""}}/></label><button className="small-action approve" onClick={()=>void completeBooking(booking)}>إكمال الحجز</button><button className="small-action" onClick={()=>void openDispute(booking)}>نزاع</button></>:<small>—</small>}</span></div>)}{!bookings.length&&<p>لا توجد طلبات حجز حالياً.</p>}</div>}</>}
  </div>;
}







