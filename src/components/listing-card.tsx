import Link from "next/link";
import { MapPin, Star } from "lucide-react";
import type { Listing } from "@/lib/data";
import { formatJod } from "@/lib/data";
import { FavoriteButton } from "@/components/favorite-button";
export function ListingCard({ item }: { item: Listing }) {
 return <article className="listing-card" dir="rtl">
  <Link href={"/item/" + item.slug} className="listing-image-wrap" aria-label={"تفاصيل " + item.title}><img className="listing-image" src={item.image} alt={item.title}/>{item.tag && <span className="image-tag">{item.tag}</span>}</Link>
  <FavoriteButton itemId={item.itemId} initialSaved={item.isSaved}/>
  <div className="listing-content"><div className="listing-category-row"><span>{item.category}</span>{item.reviews > 0 && <span className="rating"><Star size={14} fill="currentColor"/>{item.rating} <small>({item.reviews})</small></span>}</div>
   <Link href={"/item/" + item.slug} className="listing-title">{item.title}</Link><div className="listing-area"><MapPin size={14}/>{item.area}، العقبة</div>
   <div className="listing-bottom"><div><strong>{formatJod(item.price)}</strong><span> / يوم</span></div>{item.instant && <span className="instant-label">حجز فوري</span>}</div>
  </div>
 </article>;
}

