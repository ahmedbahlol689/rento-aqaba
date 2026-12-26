import type { Metadata } from "next";
import "./globals.css";
import { SiteHeader } from "@/components/site-header";
import { Footer } from "@/components/footer";
export const metadata: Metadata = { title: { default: "رنتو | استأجر مغامرتك في العقبة", template: "%s | رنتو" }, description: "سوق التأجير المحلي في العقبة. استأجر معدات البحر والتخييم والدراجات والكاميرات من أهل العقبة." };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="ar" dir="rtl"><body><SiteHeader/><main>{children}</main><Footer/></body></html>; }