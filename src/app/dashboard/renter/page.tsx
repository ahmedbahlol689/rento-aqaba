"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { CalendarDays, Heart, Search, ShieldCheck } from "lucide-react";
import { listings, formatJod, type Listing } from "@/lib/data";
import { ListingCard } from "@/components/listing-card";
import { apiFetch } from "@/lib/client-api";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

type Booking = { id:string; status:string; startDate:string; endDate:string; totalDays:number; totalPrice:string|number; cancellationFee:string|number; handoverCode:string|null; locationReviewStatus:string; item:{id:string;slug:string;title:string;images:string[];area:string;ownerId:string;owner:{name:string}} };
type Saved = { id:string;slug:string;title:string;description:string;dailyPrice:string|number;securityDeposit:string|number;area:string;images:string[];category:{slug:string;nameAr:string};owner:{name:string;avatarUrl:string|null;isVerified:boolean} };
const statusText:Record<string,string>={PENDING_APPROVAL:"بانتظار موافقة المالك",APPROVED:"مقبول · أكمل الدفع",PAID:"مدفوع · بانتظار الاستلام",ACTIVE:"إيجار نشط",COMPLETED:"مكتمل",CANCELLED:"ملغي",DISPUTED:"قيد معالجة نزاع",EXPIRED:"انتهت مهلة الطلب"};

export default function RenterDashboard(){
const [tab,setTab]=useState("حجوزاتي");const [bookings,setBookings]=useState<Booking[]>([]);const [saved,setSaved]=useState<Listing[]>([]);const [verified,setVerified]=useState(false);const [loading,setLoading]=useState(true);const [notice,setNotice]=useState("");const [error,setError]=useState("");
async function load(){
setLoading(true);setError("");
try{
const [bookingRes,savedRes,kycRes]=await Promise.all([apiFetch("/api/bookings?scope=renter"),apiFetch("/api/saved-items"),apiFetch("/api/kyc")]);
const [bookingData,savedData,kycData]=await Promise.all([bookingRes.json(),savedRes.json(),kycRes.json()]);
if(!bookingRes.ok)throw new Error(bookingData.error||"تعذّر تحميل الحجوزات.");
if(!savedRes.ok)throw new Error(savedData.error||"تعذّر تحميل المفضلة.");
setBookings(bookingData.bookings);setVerified(Boolean(kycData.isVerified));
setSaved((savedData.items as Saved[]).map(item=>({itemId:item.id,isSaved:true,slug:item.slug,title:item.title,description:item.description,category:item.category.nameAr,categorySlug:item.category.slug,price:Number(item.dailyPrice),rating:0,reviews:0,area:item.area,image:item.images[0]??"",images:item.images,owner:item.owner.name,ownerAvatar:item.owner.avatarUrl??"",verified:item.owner.isVerified,deposit:Number(item.securityDeposit),instant:false})));
}catch(err){setError(err instanceof Error?err.message:"سجّل الدخول لعرض لوحة المستأجر.");}
finally{setLoading(false)}
}
useEffect(()=>{void load()},[]);
async function cancel(booking:Booking){
if(!window.confirm("هل تريد إلغاء هذا الحجز؟ تُطبق سياسة الإلغاء قبل/بعد ٢٤ ساعة من موعد الاستلام."))return;
try{const response=await apiFetch("/api/bookings/"+booking.id+"/cancel",{method:"POST",body:JSON.stringify({reason:"إلغاء بطلب المستأجر"})});const result=await response.json();if(!response.ok)throw new Error(result.error||"تعذّر الإلغاء.");setNotice(result.cancellationFee?("تم الإلغاء. رسوم الإلغاء المحتسبة: "+formatJod(result.cancellationFee)):"تم إلغاء الحجز دون رسوم.");await load();}catch(err){setError(err instanceof Error?err.message:"تعذّر الإلغاء.")}
}
async function pay(booking:Booking){
try{const response=await apiFetch("/api/bookings/"+booking.id+"/checkout",{method:"POST",body:"{}"});const result=await response.json();if(!response.ok)throw new Error(result.error||"الدفع غير متاح.");window.location.assign(result.checkoutUrl);}catch(err){setError(err instanceof Error?err.message:"لم يتم تحصيل مبلغ؛ بوابة الدفع غير مفعّلة.");}
}
async function uploadEvidence(booking:Booking,type:"PICKUP"|"RETURN",file?:File){
if(!file)return;
try{
if(!["image/jpeg","image/png","image/webp"].includes(file.type)||file.size>8*1024*1024)throw new Error("اختر صورة حتى ٨ ميغابايت.");
const supabase=createSupabaseBrowserClient();const attemptId=crypto.randomUUID();
const signed=await apiFetch("/api/bookings/"+booking.id+"/evidence/upload-url",{method:"POST",body:JSON.stringify({kind:type,attemptId,contentType:file.type})});const data=await signed.json();if(!signed.ok)throw new Error(data.error||"تعذّر تجهيز رفع الصورة.");
const uploaded=await supabase.storage.from(data.bucket).uploadToSignedUrl(data.path,data.token,file,{contentType:file.type,upsert:false});if(uploaded.error)throw new Error("تعذّر رفع صورة التسليم.");
const recorded=await apiFetch("/api/bookings/"+booking.id+"/evidence",{method:"POST",body:JSON.stringify({path:data.path,kind:type})});const result=await recorded.json();if(!recorded.ok)throw new Error(result.error||"تعذّر تسجيل الصورة.");
setNotice("تم حفظ صورة التوثيق في مساحة خاصة.");await load();
}catch(err){setError(err instanceof Error?err.message:"تعذّر رفع الصورة.");}
}
async function openDispute(booking:Booking){
const reason=window.prompt("اشرح المشكلة التي تحتاج تدخل فريق رنتو:")||"";if(reason.trim().length<8){setError("اكتب وصفاً واضحاً لا يقل عن ٨ أحرف.");return;}
try{const response=await apiFetch("/api/bookings/"+booking.id+"/disputes",{method:"POST",body:JSON.stringify({reason})});const result=await response.json();if(!response.ok)throw new Error(result.error||"تعذّر فتح النزاع.");setNotice("تم إرسال النزاع لفريق رنتو.");await load();}catch(err){setError(err instanceof Error?err.message:"تعذّر فتح النزاع.");}
}
async function review(booking:Booking){
const rating=Number(window.prompt("قيّم المالك من ١ إلى ٥:", "5"));if(!Number.isInteger(rating)||rating<1||rating>5){setError("التقييم من ١ إلى ٥.");return;}
try{const response=await apiFetch("/api/bookings/"+booking.id+"/review",{method:"POST",body:JSON.stringify({rating})});const result=await response.json();if(!response.ok)throw new Error(result.error||"تعذّر حفظ التقييم.");setNotice("شكراً لتقييمك.");await load();}catch(err){setError(err instanceof Error?err.message:"تعذّر حفظ التقييم.");}
}
const upcoming=bookings.filter(b=>["PENDING_APPROVAL","APPROVED","PAID","ACTIVE"].includes(b.status));
return <div className="container dashboard-shell" dir="rtl"><div className="dashboard-head"><div><h1>لوحة المستأجر</h1><p>تابع حجوزاتك والأغراض التي حفظتها.</p></div><Link href="/explore" className="new-listing-button"><Search size={15}/> اكتشف أغراضاً</Link></div>
<div className="dashboard-tabs">{["حجوزاتي","المفضلة","السجل"].map(t=><button key={t} onClick={()=>setTab(t)} className={"dashboard-tab "+(tab===t?"active":"")}>{t}</button>)}</div>
{error&&<p className="auth-error" role="alert">{error}</p>}{notice&&<p className="notice" role="status">{notice}</p>}
<div className="stats-grid"><div className="stat-card"><div className="stat-label"><span>حجوزاتي القادمة</span><CalendarDays size={15}/></div><strong>{upcoming.length}</strong><span className="stat-change">طلباتك النشطة والقادمة</span></div><div className="stat-card"><div className="stat-label"><span>أغراض محفوظة</span><Heart size={15}/></div><strong>{saved.length}</strong><span className="stat-change">قائمة المفضلة</span></div><div className="stat-card"><div className="stat-label"><span>الهوية</span><ShieldCheck size={15}/></div><strong className="verified-state">{verified?"موثّقة ✓":"بحاجة للتحقق"}</strong><span className="stat-change">{verified?"يمكنك طلب الحجز":"التحقق مطلوب قبل الحجز"}</span></div></div>
<div className="renter-grid"><div className="dash-panel"><div className="dash-panel-head"><h2>{tab==="حجوزاتي"?"حجوزاتي القادمة":tab==="المفضلة"?"أغراض محفوظة":"سجل الحجوزات"}</h2><Link href="/explore">استكشف المزيد <Search size={12}/></Link></div>
{loading?<p>جارٍ التحميل…</p>:tab==="المفضلة"?saved.length?<div className="saved-grid">{saved.map(item=><ListingCard key={item.itemId} item={item}/>)}</div>:<p>لم تحفظ أي أغراض بعد.</p>:tab==="حجوزاتي"?upcoming.length?bookings.filter(b=>upcoming.includes(b)).map(booking=><div className="rental-card" key={booking.id}><img src={booking.item.images[0]} alt={booking.item.title}/><div><span className="status-badge blue">{booking.locationReviewStatus==="PENDING"?"بانتظار مراجعة إشارة الموقع":statusText[booking.status]||booking.status}</span><h3>{booking.item.title}</h3><p>{new Date(booking.startDate).toLocaleDateString("ar-JO")} – {new Date(booking.endDate).toLocaleDateString("ar-JO")} · {booking.item.area}</p><p>الإجمالي: {formatJod(Number(booking.totalPrice))}{Number(booking.cancellationFee)>0?" · رسوم الإلغاء "+formatJod(Number(booking.cancellationFee)):""}</p>{booking.handoverCode&&<p>رمز الاستلام: <strong>{booking.handoverCode}</strong> · لا تشاركه إلا عند التسليم</p>}<div className="rental-actions">{["PENDING_APPROVAL","APPROVED","PAID"].includes(booking.status)&&<button className="small-action" onClick={()=>void cancel(booking)}>إلغاء الحجز</button>}{booking.status==="APPROVED"&&<button className="small-action approve" onClick={()=>void pay(booking)}>ادفع الآن</button>}{["PAID","ACTIVE"].includes(booking.status)&&<label className="small-action upload-handover">رفع صورة {booking.status==="PAID"?"الاستلام":"الإعادة"}<input type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={e=>{void uploadEvidence(booking,booking.status==="PAID"?"PICKUP":"RETURN",e.target.files?.[0]);e.currentTarget.value=""}}/></label>}{booking.status==="ACTIVE"&&<button className="small-action" onClick={()=>void openDispute(booking)}>فتح نزاع</button>}{booking.status==="COMPLETED"&&<button className="small-action" onClick={()=>void review(booking)}>قيّم المالك</button>}</div></div></div>):<p>لا توجد حجوزات قادمة.</p>:bookings.filter(b=>["COMPLETED","CANCELLED","DISPUTED","EXPIRED"].includes(b.status)).length?bookings.filter(b=>["COMPLETED","CANCELLED","DISPUTED","EXPIRED"].includes(b.status)).map(booking=><div className="data-row" key={booking.id}><span>{booking.item.title}</span><span>{new Date(booking.startDate).toLocaleDateString("ar-JO")}</span><span>{statusText[booking.status]||booking.status}</span><span>{formatJod(Number(booking.totalPrice))}</span><span>{booking.status==="COMPLETED"&&<><button className="small-action" onClick={()=>void review(booking)}>قيّم المالك</button><button className="small-action" onClick={()=>void openDispute(booking)}>فتح نزاع</button></>}</span></div>):<div className="history-empty">لا توجد حجوزات سابقة حالياً.</div>}
</div>
<div className="dash-panel"><div className="dash-panel-head"><h2>سلامتك أولاً</h2></div><div className="reminder-panel"><div className="detail-feature"><span className="detail-feature-icon"><ShieldCheck size={16}/></span><div><strong>{verified?"حسابك موثّق":"أكمل التحقق من هويتك"}</strong><small>تأكيد الهوية والوجه مطلوب لإرسال الحجز.</small></div></div><p>اتفق مع المالك على نقطة الاستلام وموعد الإعادة، ووثّق حالة الغرض عند الاستلام والإرجاع.</p><Link className="text-link" href="/verify">إدارة التحقق من الهوية</Link><br/><Link className="text-link" href="/faq">دليل الاستئجار الآمن</Link></div></div></div></div>;
}



