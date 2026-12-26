import { Suspense } from "react";
import ExploreClient from "./explore-client";
import { getMarketplaceListings } from "@/lib/marketplace-data";
export default async function ExplorePage({searchParams}:{searchParams:Promise<{startDate?:string;endDate?:string;date?:string}>}) {
  const params=await searchParams;
  const startDate=params.startDate??params.date;
  const items = await getMarketplaceListings({startDate,endDate:params.endDate});
  return <Suspense fallback={<div>جارٍ تحميل الأغراض…</div>}><ExploreClient initialListings={items} /></Suspense>;
}
