"use client";
import Link from "next/link";
import { useState } from "react";
import { Menu, X, Heart, CircleUserRound } from "lucide-react";
export function SiteHeader() {
 const [open, setOpen] = useState(false);
 return <header className="site-header" dir="rtl"><div className="container header-inner">
  <Link href="/" className="brand" aria-label="رنتو، الصفحة الرئيسية"><span className="brand-mark">ر</span><span>رنتو<span className="brand-dot">.</span></span></Link>
  <nav className={open ? "main-nav nav-open" : "main-nav"}><Link href="/explore" onClick={() => setOpen(false)}>استكشف</Link><Link href="/dashboard/lender" onClick={() => setOpen(false)}>أجّر أغراضك</Link><Link href="/faq" onClick={() => setOpen(false)}>كيف تعمل رنتو؟</Link></nav>
  <div className="header-actions"><Link href="/dashboard/renter" className="icon-button" aria-label="المفضلة"><Heart size={19}/></Link><Link className="login-button" href="/auth"><CircleUserRound size={18}/><span>حسابي</span></Link></div>
  <button className="mobile-menu" aria-label={open ? "إغلاق القائمة" : "فتح القائمة"} onClick={() => setOpen(!open)}>{open ? <X/> : <Menu/>}</button>
 </div></header>;
}