/** Small bilingual copy map to keep the UI ready for locale-aware components. */
export const messages = {
 ar: { explore: "استكشف", rent: "أجّر أغراضك", account: "حسابي", aqaba: "العقبة", currency: "د.أ", book: "أرسل طلب الحجز" },
 en: { explore: "Explore", rent: "List an item", account: "My account", aqaba: "Aqaba", currency: "JOD", book: "Request to book" },
} as const;
export type Locale = keyof typeof messages;