"use client";
import { useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ChevronLeft, SlidersHorizontal } from "lucide-react";
import { categories, type Listing } from "@/lib/data";
import { ListingCard } from "@/components/listing-card";

export default function ExplorePage({ initialListings }: { initialListings: Listing[] }) {
  const params = useSearchParams();
  const [category, setCategory] = useState(params.get("category") ?? "all");
  const [area, setArea] = useState(params.get("area") ?? "all");
  const [instant, setInstant] = useState(false);
  const [maxPrice, setMaxPrice] = useState(50);
  const [sort, setSort] = useState("recommended");
  const filtered = useMemo(() => {
    let result = initialListings.filter((x) => (category === "all" || x.categorySlug === category) && x.price <= maxPrice && (area === "all" || x.area === area) && (!instant || x.instant));
    if (sort === "price") result = [...result].sort((a, b) => a.price - b.price);
    if (sort === "rating") result = [...result].sort((a, b) => b.rating - a.rating);
    return result;
  }, [initialListings, category, area, instant, maxPrice, sort]);
  return <div className="container page-shell" dir="rtl"><div className="breadcrumb"><a href="/">الرئيسية</a><ChevronLeft size={13}/><span>استكشف</span></div><div className="explore-top"><div><h1 className="page-title">أغراض للإيجار في العقبة</h1><p className="page-subtitle">{params.get("startDate")||params.get("date")?("الأغراض المتاحة من "+(params.get("startDate")||params.get("date"))+(params.get("endDate")?" إلى "+params.get("endDate"):"")):"أغراض معروضة من أهل العقبة مباشرة"}</p></div><div className="explore-tools"><button className={"filter-pill "+(instant?"active":"")} onClick={()=>setInstant(!instant)}><SlidersHorizontal size={14}/> حجز فوري</button><button className="filter-pill" onClick={()=>{setCategory("all");setArea("all");setInstant(false);setMaxPrice(50)}}>إعادة ضبط الفلاتر</button></div></div>
  <div className="explore-layout"><aside className="filter-sidebar"><div className="filter-group"><h3>الفئات</h3><label className="check-row"><input type="radio" name="category" checked={category==="all"} onChange={()=>setCategory("all")}/> كل الفئات <span className="push">{initialListings.length}</span></label>{categories.map(c=><label className="check-row" key={c.slug}><input type="radio" name="category" checked={category===c.slug} onChange={()=>setCategory(c.slug)}/>{c.icon} {c.name}<span className="push">{initialListings.filter(x=>x.categorySlug===c.slug).length}</span></label>)}</div><div className="filter-group"><h3>السعر اليومي</h3><div className="price-labels"><span>٠ د.أ</span><span>{maxPrice} د.أ</span></div><input className="price-range" type="range" min="10" max="200" step="2" value={maxPrice} onChange={e=>setMaxPrice(Number(e.target.value))}/></div><div className="filter-group"><h3>المنطقة</h3>{["كل العقبة","الشاطئ الجنوبي","وسط البلد","تالا باي","المارينا"].map((a,i)=><label className="check-row" key={a}><input type="radio" name="area" checked={area===(i===0?"all":a)} onChange={()=>setArea(i===0?"all":a)}/>{a}</label>)}</div><div className="filter-group"><label className="check-row"><input type="checkbox" checked={instant} onChange={e=>setInstant(e.target.checked)}/> متاح للحجز الفوري</label></div></aside>
  <section className="explore-results"><div className="explore-results-head"><span>عرض {filtered.length} نتائج</span><select className="sort-select" value={sort} onChange={e=>setSort(e.target.value)}><option value="recommended">ترتيب: الأحدث</option><option value="price">السعر: الأقل أولاً</option><option value="rating">الأعلى تقييماً</option></select></div>{filtered.length?<div className="listings-grid">{filtered.map(x=><ListingCard key={x.itemId ?? x.slug} item={x}/>)}</div>:<div className="no-results">{initialListings.length ? "ما لقينا أغراض بهذه الفلاتر. جرّب تغيّر اختيارك." : "لا توجد إعلانات منشورة بعد. ارجع لاحقاً أو أضف غرضك الأول."}</div>}</section></div></div>;
}

