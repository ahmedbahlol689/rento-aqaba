import "server-only";
import { prisma } from "@/lib/prisma";
import { listings, type Listing } from "@/lib/data";
import { isDatabaseConfigured } from "@/lib/server-config";

function fromDatabaseItem(item: {
  id: string; slug: string; title: string; description: string; dailyPrice: unknown; weeklyPrice: unknown; securityDeposit: unknown; rules: string | null;
  area: string; images: string[]; category: { slug: string; nameAr: string };
  owner: { name: string; avatarUrl: string | null; isVerified: boolean };
  bookings: { review: { rating: number } | null }[];
}): Listing {
  const ratings = item.bookings.flatMap((booking) => booking.review ? [booking.review.rating] : []);
  return {
    itemId: item.id,
    slug: item.slug,
    title: item.title,
    category: item.category.nameAr,
    categorySlug: item.category.slug,
    price: Number(item.dailyPrice),
    weeklyPrice: item.weeklyPrice ? Number(item.weeklyPrice) : null,
    rules: item.rules,
    rating: ratings.length ? ratings.reduce((sum, value) => sum + value, 0) / ratings.length : 0,
    reviews: ratings.length,
    area: item.area,
    image: item.images[0] ?? "",
    images: item.images,
    owner: item.owner.name,
    ownerAvatar: item.owner.avatarUrl ?? "",
    verified: item.owner.isVerified,
    deposit: Number(item.securityDeposit),
    instant: false,
    description: item.description,
  };
}

const listingIncludes = {
  category: { select: { slug: true, nameAr: true } },
  owner: { select: { name: true, avatarUrl: true, isVerified: true } },
  bookings: { select: { review: { select: { rating: true } } } },
} as const;

export async function getMarketplaceListings(range?: { startDate?: string; endDate?: string }): Promise<Listing[]> {
  if (!isDatabaseConfigured) return process.env.NODE_ENV === "development" && !range?.startDate && !range?.endDate ? listings.filter((item) => item.categorySlug) : [];
  try {
    const rows = await prisma.item.findMany({
      where: { isAvailable: true, isApproved: true, approvalStatus: "APPROVED", city: "Aqaba" },
      include: listingIncludes,
      orderBy: { createdAt: "desc" },
    });
    let availableRows = rows;
    const start = range?.startDate ? new Date(range.startDate + "T00:00:00.000Z") : null;
    const end = range?.endDate ? new Date(range.endDate + "T00:00:00.000Z") : null;
    if (start && end && !Number.isNaN(start.getTime()) && !Number.isNaN(end.getTime()) && end > start) {
      await prisma.booking.updateMany({ where: { status: "PENDING_APPROVAL", requestExpiresAt: { lte: new Date() } }, data: { status: "EXPIRED" } });
      const conflicts = await prisma.booking.findMany({
        where: {
          itemId: { in: rows.map((row) => row.id) },
          startDate: { lt: end },
          endDate: { gt: start },
          OR: [
            { status: { in: ["APPROVED", "PAID", "ACTIVE", "DISPUTED"] } },
            { status: "PENDING_APPROVAL", OR: [{ requestExpiresAt: null }, { requestExpiresAt: { gt: new Date() } }] },
          ],
        },
        select: { itemId: true },
      });
      const unavailable = new Set(conflicts.map((booking) => booking.itemId));
      availableRows = rows.filter((item) => !unavailable.has(item.id));
    }
    return availableRows.map(fromDatabaseItem);
  } catch {
    return [];
  }
}

export async function getMarketplaceListing(slug: string): Promise<Listing | null> {
  if (!isDatabaseConfigured) return process.env.NODE_ENV === "development" ? listings.find((item) => item.slug === slug) ?? null : null;
  try {
    const row = await prisma.item.findFirst({
      where: { slug, isAvailable: true, isApproved: true, approvalStatus: "APPROVED" },
      include: listingIncludes,
    });
    return row ? fromDatabaseItem(row) : null;
  } catch {
    return null;
  }
}




