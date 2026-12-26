import "server-only";
export type CheckoutRequest = { bookingId: string; amount: number; currency?: string };
export async function createPaymentSession(_input: CheckoutRequest) {
 throw new Error("Payment provider is not configured. No payment was collected.");
}
export async function sendBookingNotification(_phone: string, _message: string) {
 return { delivered: false, mode: "unconfigured" as const };
}


