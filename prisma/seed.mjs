import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const data = [
  { slug: "sea", nameAr: "رياضات بحرية", nameEn: "Water sports", icon: "🏄" },
  { slug: "camping", nameAr: "تخييم ومغامرات", nameEn: "Camping & adventure", icon: "⛺" },
  { slug: "bikes", nameAr: "دراجات", nameEn: "Bikes", icon: "🚲" },
  { slug: "cameras", nameAr: "كاميرات", nameEn: "Cameras", icon: "📷" },
  { slug: "games", nameAr: "ألعاب وترفيه", nameEn: "Games & fun", icon: "🎮" },
  { slug: "events", nameAr: "مناسبات", nameEn: "Events", icon: "🎉" },
  { slug: "fashion", nameAr: "ملابس وفساتين", nameEn: "Fashion & dresses", icon: "👗" },
  { slug: "cars", nameAr: "سيارات", nameEn: "Cars", icon: "🚗" },
  { slug: "construction", nameAr: "أدوات بناء", nameEn: "Construction tools", icon: "🛠️" },
];

try {
  for (const category of data) {
    await prisma.category.upsert({ where: { slug: category.slug }, create: category, update: category });
  }
  console.log("Rento categories seeded.");
} finally {
  await prisma.$disconnect();
}
