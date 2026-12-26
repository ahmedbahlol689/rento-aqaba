export const PLATFORM_COMMISSION_RATE = 0.03;
export const FREE_CANCELLATION_HOURS = 24;
export const LATE_CANCELLATION_FEE_RATE = 0.5;

function roundCurrency(value: number) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function calculateRentalFees(dailyPrice: number, totalDays: number, deposit: number, weeklyPrice?: number | null) {
  const fullWeeks = Math.floor(totalDays / 7);
  const remainingDays = totalDays % 7;
  const itemFee = roundCurrency(weeklyPrice && weeklyPrice > 0
    ? fullWeeks * weeklyPrice + remainingDays * dailyPrice
    : dailyPrice * totalDays);
  const serviceFee = roundCurrency(itemFee * PLATFORM_COMMISSION_RATE);
  return {
    itemFee,
    serviceFee,
    depositAmount: roundCurrency(deposit),
    totalPrice: roundCurrency(itemFee + deposit),
  };
}

export function calculateCancellationFee(itemFee: number, hoursUntilStart: number, cancelledByOwner = false) {
  if (cancelledByOwner || hoursUntilStart >= FREE_CANCELLATION_HOURS) return 0;
  return roundCurrency(itemFee * LATE_CANCELLATION_FEE_RATE);
}
