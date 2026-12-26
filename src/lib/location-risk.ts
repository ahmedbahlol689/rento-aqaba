export type LocationSignals = {
  gpsCountry?: string;
  ipCountry?: string;
  vpnOrProxyRisk?: boolean;
  phoneVerified: boolean;
  emailVerified: boolean;
  identityApproved: boolean;
};
/** Treat IP/VPN results as risk signals, not proof of a person's location. */
export function assessBookingEligibility(signals: LocationSignals) {
  if (!signals.phoneVerified || !signals.emailVerified) return { decision: "BLOCK" as const, reason: "CONTACT_VERIFICATION_REQUIRED" };
  if (!signals.identityApproved) return { decision: "BLOCK" as const, reason: "IDENTITY_VERIFICATION_REQUIRED" };
  if (signals.gpsCountry !== "JO") return { decision: "BLOCK" as const, reason: "LOCATION_OUTSIDE_JORDAN" };
  if (signals.ipCountry && signals.ipCountry !== "JO" || signals.vpnOrProxyRisk) return { decision: "MANUAL_REVIEW" as const, reason: "LOCATION_RISK_REVIEW" };
  return { decision: "ALLOW" as const, reason: "ELIGIBLE" };
}