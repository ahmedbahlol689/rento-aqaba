import "server-only";
import { serverConfig } from "@/lib/server-config";

export type DeviceLocation = { latitude: number; longitude: number; accuracy: number };
export type LocationDecision = { status: "CLEAR" | "PENDING" | "OUTSIDE" | "UNAVAILABLE"; reason: string; signals?: Record<string, unknown> };

function insideJordanBounds(location: DeviceLocation) {
  // Coarse bounds are only one signal; they do not prove a person's location.
  return location.latitude >= 29.18 && location.latitude <= 33.38 &&
    location.longitude >= 34.8 && location.longitude <= 39.4;
}

export async function checkCurrentJordanLocation(request: Request, location?: DeviceLocation): Promise<LocationDecision> {
  if (!location || !Number.isFinite(location.latitude) || !Number.isFinite(location.longitude) ||
      !Number.isFinite(location.accuracy) || location.accuracy <= 0 || location.accuracy > 1000) {
    return { status: "OUTSIDE", reason: "GPS_ACCURACY_REQUIRED" };
  }
  if (!insideJordanBounds(location)) return { status: "OUTSIDE", reason: "GPS_OUTSIDE_JORDAN" };
  if (serverConfig.location.provider !== "ipqualityscore" || !serverConfig.location.apiKey) {
    return { status: "UNAVAILABLE", reason: "LOCATION_PROVIDER_NOT_CONFIGURED" };
  }

  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const ip = request.headers.get("x-real-ip")?.trim() || forwarded;
  if (!ip || ip === "127.0.0.1" || ip === "::1") return { status: "UNAVAILABLE", reason: "PUBLIC_IP_UNAVAILABLE" };

  try {
    const url = new URL("https://ipqualityscore.com/api/json/ip/" + encodeURIComponent(serverConfig.location.apiKey) + "/" + encodeURIComponent(ip));
    url.searchParams.set("strictness", "1");
    const userAgent = request.headers.get("user-agent");
    if (userAgent) url.searchParams.set("user_agent", userAgent);
    const response = await fetch(url, { signal: AbortSignal.timeout(6000), cache: "no-store" });
    if (!response.ok) return { status: "UNAVAILABLE", reason: "LOCATION_PROVIDER_ERROR" };
    const result = await response.json() as {
      success?: boolean; country_code?: string; proxy?: boolean; vpn?: boolean; tor?: boolean;
      active_vpn?: boolean; active_tor?: boolean; fraud_score?: number; request_id?: string;
    };
    if (!result.success || !result.country_code) return { status: "UNAVAILABLE", reason: "LOCATION_LOOKUP_FAILED" };
    const signals = {
      ipCountry: result.country_code,
      vpn: Boolean(result.vpn || result.active_vpn),
      proxy: Boolean(result.proxy),
      tor: Boolean(result.tor || result.active_tor),
      fraudScore: typeof result.fraud_score === "number" ? result.fraud_score : null,
      gpsAccuracy: Math.round(location.accuracy),
      providerRequestId: result.request_id ?? null,
    };
    if (result.country_code !== "JO") return { status: "OUTSIDE", reason: "IP_OUTSIDE_JORDAN", signals };
    if (signals.vpn || signals.proxy || signals.tor || (signals.fraudScore !== null && signals.fraudScore >= 90)) {
      return { status: "PENDING", reason: "ANONYMIZER_OR_HIGH_RISK_NETWORK", signals };
    }
    return { status: "CLEAR", reason: "IP_AND_GPS_IN_JORDAN", signals };
  } catch {
    return { status: "UNAVAILABLE", reason: "LOCATION_PROVIDER_UNAVAILABLE" };
  }
}


