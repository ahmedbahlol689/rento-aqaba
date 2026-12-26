"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, Check, ClipboardCheck, CircleDollarSign, ShieldCheck, Users } from "lucide-react";
import { apiFetch } from "@/lib/client-api";
import { formatJod } from "@/lib/data";

type Verification = { id:string; user:{name:string;email:string;phone:string|null}; documentType:string; documentExpiresAt:string|null; images:{front:string|null;back:string|null;selfie:string|null} };
type Item = { id:string;title:string;description:string;dailyPrice:string;area:string;images:string[];owner:{name:string};category:{nameAr:string} };
type Dispute = { id:string;subject:string;description:string;openedBy:{name:string};booking:{item:{title:string};renter:{name:string};handoverEvidence:{id:string;type:string;url:string|null}[]} };
type LocationReview = { id:string;createdAt:string;locationRiskSummary:Record<string,unknown>|null;renter:{name:string;email:string};item:{title:string;area:string} };
type Stats = {users:number;items:number;bookings:number;pendingBookings:number;transactionVolume:number;platformCommission:number};
const tabs=["التحقق من الهوية","مراجعة الإعلانات","مخاطر الموقع","النزاعات"];
export default function AdminDashboard(){
const [tab,setTab]=useState(tabs[0]);const [notice,setNotice]=useState("");const [error,setError]=useState("");const [loading,setLoading]=useState(true);
const [verifications,setVerifications]=useState<Verification[]>([]);const [items,setItems]=useState<Item[]>([]);const [disputes,setDisputes]=useState<Dispute[]>([]);const [locations,setLocations]=useState<LocationReview[]>([]);const [stats,setStats]=useState<Stats>({users:0,items:0,bookings:0,pendingBookings:0,transactionVolume:0,platformCommission:0});const [liveChecks,setLiveChecks]=useState<Record<string,boolean>>({});
async function load(){
setLoading(true);setError("");
try{
const responses=await Promise.all(["/api/admin/overview","/api/admin/verifications","/api/admin/items","/api/admin/disputes","/api/admin/location-reviews"].map((url)=>apiFetch(url)));
const values=await Promise.all(responses.map(r=>r.json()));
const bad=responses.findIndex(r=>!r.ok);if(bad>=0)throw new Error(values[bad].error||"تعذّر تحميل بيانات الإدارة.");
setStats(values[0]);setVerifications(values[1].requests);setItems(values[2].items);setDisputes(values[3].disputes);setLocations(values[4].bookings);
}catch(err){setError(err instanceof Error?err.message:"سجّل الدخول بحساب مسؤول.");}
finally{setLoading(false)}
}
useEffect(()=>{void load()},[]);
async function send(url:string,body:unknown,success:string){
setError("");setNotice("");
try{const response=await apiFetch(url,{method:"PATCH",body:JSON.stringify(body)});const result=await response.json();if(!response.ok)throw new Error(result.error||"تعذّرت العملية.");setNotice(success);await load();}
catch(err){setError(err instanceof Error?err.message:"تعذّرت العملية.");}
}
async function reviewIdentity(record:Verification,decision:"approve"|"reject"){
if(decision==="approve"&&!liveChecks[record.id]){setError("تحقق من الوجه والحيوية عبر مكالمة مباشرة أو حضور شخصي قبل الموافقة.");return;}
const reason=decision==="reject"?window.prompt("سبب الرفض للمستخدم:")||"":undefined;
if(decision==="reject"&&!reason)return;
await send("/api/admin/verifications",{verificationId:record.id,decision,reason,faceMatchPassed:decision==="approve",livenessPassed:decision==="approve"},decision==="approve"?"تم اعتماد التحقق بعد المراجعة المباشرة.":"تم رفض الطلب وإرسال السبب.");
}
async function reviewItem(item:Item,decision:"approve"|"reject"){
const reason=decision==="reject"?window.prompt("سبب رفض الإعلان:")||"":undefined;if(decision==="reject"&&!reason)return;
await send("/api/admin/items",{itemId:item.id,decision,reason},decision==="approve"?"تم اعتماد الإعلان ونشره.":"تم رفض الإعلان.");
}
async function reviewDispute(dispute:Dispute,decision:"resolve"|"reject"){
const resolution=window.prompt("اكتب قرار المعالجة وملخصه:")||"";if(resolution.trim().length<8){setError("اكتب شرحاً لا يقل عن ٨ أحرف.");return;}
await send("/api/admin/disputes",{disputeId:dispute.id,decision,resolution},decision==="resolve"?"تم تسجيل معالجة النزاع.":"تم إغلاق النزاع مع توثيق القرار.");
}
return <div className="container dashboard-shell" dir="rtl"><div className="dashboard-head"><div><h1>لوحة الإدارة</h1><p>راجع التوثيق والإعلانات ومخاطر الموقع والنزاعات.</p></div><span className="status-badge ok"><ShieldCheck size={12}/> مسؤول النظام</span><Link className="small-action" href="/dashboard/admin/privacy-requests">طلبات الخصوصية</Link></div>
<div className="admin-cards"><button className="admin-action" onClick={()=>setTab(tabs[0])}><span className="admin-action-icon"><Users size={18}/></span><div><strong>طلبات التحقق</strong><small>{verifications.length} طلب ينتظر المراجعة</small></div></button><button className="admin-action" onClick={()=>setTab(tabs[1])}><span className="admin-action-icon"><ClipboardCheck size={18}/></span><div><strong>إعلانات جديدة</strong><small>{items.length} إعلان ينتظر الموافقة</small></div></button><button className="admin-action" onClick={()=>setTab(tabs[3])}><span className="admin-action-icon warn"><AlertTriangle size={18}/></span><div><strong>نزاعات مفتوحة</strong><small>{disputes.length} حالة</small></div></button></div>
<div className="stats-grid"><div className="stat-card"><div className="stat-label"><span>المستخدمون</span><Users size={15}/></div><strong>{stats.users}</strong><span className="stat-change">عدد الحسابات</span></div><div className="stat-card"><div className="stat-label"><span>الحجوزات</span><ClipboardCheck size={15}/></div><strong>{stats.bookings}</strong><span className="stat-change">{stats.pendingBookings} بانتظار المالك</span></div><div className="stat-card"><div className="stat-label"><span>أجرة الحجوزات المكتملة</span><CircleDollarSign size={15}/></div><strong>{formatJod(stats.transactionVolume)}</strong><span className="stat-change">من دون مبالغ التأمين</span></div><div className="stat-card"><div className="stat-label"><span>عمولة رنتو التقديرية</span><CircleDollarSign size={15}/></div><strong>{formatJod(stats.platformCommission)}</strong><span className="stat-change">٣٪ مسجلة محاسبياً · غير محصلة</span></div></div>
<div className="dashboard-tabs">{tabs.map(t=><button key={t} className={"dashboard-tab "+(tab===t?"active":"")} onClick={()=>setTab(t)}>{t}</button>)}</div>
{error&&<p className="auth-error" role="alert">{error}</p>}{notice&&<p className="notice" role="status">{notice}</p>}
{loading?<div className="dash-panel">جارٍ تحميل البيانات…</div>:tab===tabs[0]?<div className="dash-panel"><h2>طلبات التحقق</h2>{verifications.map(v=><div className="admin-review-card" key={v.id}><h3>{v.user.name} · {v.documentType==="PASSPORT"?"جواز سفر":"هوية أردنية"}</h3><p>{v.user.email} · {v.user.phone||"لا يوجد هاتف"} · انتهاء الوثيقة: {v.documentExpiresAt?new Date(v.documentExpiresAt).toLocaleDateString("ar-JO"):"غير محدد"}</p><div className="kyc-review-images">{([{label:"الوثيقة",url:v.images.front},{label:"الخلف",url:v.images.back},{label:"صورة الوجه",url:v.images.selfie}] as const).filter((image)=>Boolean(image.url)).map((image)=><a key={image.label} href={image.url ?? undefined} target="_blank" rel="noreferrer"><img src={image.url ?? ""} alt={image.label}/><span>{image.label}</span></a>)}</div><label className="agreement-check"><input type="checkbox" checked={Boolean(liveChecks[v.id])} onChange={e=>setLiveChecks({...liveChecks,[v.id]:e.target.checked})}/> أجريت مطابقة الوجه وفحص الحيوية في مكالمة مباشرة أو بحضور الشخص.</label><div className="row-actions"><button className="small-action approve" onClick={()=>void reviewIdentity(v,"approve")}>اعتماد</button><button className="small-action" onClick={()=>void reviewIdentity(v,"reject")}>رفض مع سبب</button></div></div>)}{!verifications.length&&<p>لا توجد طلبات تحقق معلقة.</p>}</div>:tab===tabs[1]?<div className="dash-panel"><h2>إعلانات تنتظر المراجعة</h2>{items.map(item=><div className="admin-review-card" key={item.id}><h3>{item.title}</h3><p>{item.owner.name} · {item.category.nameAr} · {item.area} · {formatJod(Number(item.dailyPrice))}/يوم</p><p>{item.description}</p><div className="kyc-review-images">{item.images.map((url,i)=><a key={url} href={url} target="_blank" rel="noreferrer"><img src={url} alt={"صورة الإعلان "+(i+1)}/></a>)}</div><div className="row-actions"><button className="small-action approve" onClick={()=>void reviewItem(item,"approve")}>اعتماد</button><button className="small-action" onClick={()=>void reviewItem(item,"reject")}>رفض مع سبب</button></div></div>)}{!items.length&&<p>لا توجد إعلانات معلقة.</p>}</div>:tab===tabs[2]?<div className="dash-panel"><h2>طلبات موقع تحتاج مراجعة</h2>{locations.map(record=><div className="admin-review-card" key={record.id}><h3>{record.renter.name} · {record.item.title}</h3><p>{record.renter.email} · {record.item.area} · {new Date(record.createdAt).toLocaleString("ar-JO")}</p><pre className="risk-details">{JSON.stringify(record.locationRiskSummary,null,2)}</pre><div className="row-actions"><button className="small-action approve" onClick={()=>void send("/api/admin/location-reviews",{bookingId:record.id,decision:"approve"},"تم السماح للمالك بمراجعة الطلب.")}>السماح بالمراجعة</button><button className="small-action" onClick={()=>void send("/api/admin/location-reviews",{bookingId:record.id,decision:"reject"},"تم رفض الطلب بسبب إشارة الموقع.")}>رفض وإلغاء الطلب</button></div></div>)}{!locations.length&&<p>لا توجد طلبات موقع معلقة.</p>}</div>:<div className="dash-panel"><h2>النزاعات المفتوحة</h2>{disputes.map(dispute=><div className="admin-review-card" key={dispute.id}><h3>{dispute.subject}</h3><p>{dispute.openedBy.name} · {dispute.booking.renter.name} · {dispute.booking.item.title}</p><p>{dispute.description}</p><div className="kyc-review-images">{dispute.booking.handoverEvidence.filter((entry)=>entry.url).map((entry)=><a key={entry.id} href={entry.url??undefined} target="_blank" rel="noreferrer"><img src={entry.url??""} alt={"دليل "+entry.type}/><span>{entry.type==="PICKUP"?"صورة الاستلام":"صورة الإعادة"}</span></a>)}</div><div className="row-actions"><button className="small-action approve" onClick={()=>void reviewDispute(dispute,"resolve")}>تسجيل المعالجة</button><button className="small-action" onClick={()=>void reviewDispute(dispute,"reject")}>إغلاق مع سبب</button></div></div>)}{!disputes.length&&<p>لا توجد نزاعات مفتوحة.</p>}</div>}
</div>;
}






