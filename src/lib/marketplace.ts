export const marketplaceConfig = {
  model: "peer-to-peer" as const,
  commissionRate: 0.03,
  cancellation: { freeUntilHoursBeforeStart: 24, lateFeeRate: 0.5, lateFeeRecipient: "LENDER", depositRefundOnCancellation: true, commissionOnLateFee: false },
  allowedLocationCountry: "JO",
  supportedIdentityDocuments: ["JORDAN_NATIONAL_ID", "PASSPORT"] as const,
  identityChecks: ["document-validity", "face-match", "liveness"] as const,
  locationRiskSignals: ["gps-location", "ip-country", "vpn-or-proxy-risk"] as const,
  roles: ["RENTER", "LENDER", "ADMIN"] as const,
};