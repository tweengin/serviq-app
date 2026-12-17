/**
 * Zero-cost client & server geographic utilities.
 * Never calls Distance Matrix API; computes bird's-eye distance via Haversine
 * and generates unlimited free Google Maps URLs links.
 */

export interface LatLngPoint {
  lat: number;
  lng: number;
}

const EARTH_RADIUS_KM = 6371;

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function haversineKm(a: LatLngPoint, b: LatLngPoint): number {
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);

  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);

  const h =
    sinDLat * sinDLat + Math.cos(lat1) * Math.cos(lat2) * sinDLng * sinDLng;
  return 2 * EARTH_RADIUS_KM * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export function formatDistanceKm(km: number): string {
  if (!Number.isFinite(km) || km < 0) return "";
  if (km < 1) {
    return `${Math.max(50, Math.round((km * 1000) / 10) * 10)} m`;
  }
  return `${km.toFixed(1).replace(".", ",")} km`;
}

export function buildFreeGoogleMapsDirUrl(params: {
  origin?: LatLngPoint | null;
  destLat?: number | null;
  destLng?: number | null;
  placeId?: string | null;
  queryFallback?: string;
}): string {
  const url = new URL("https://www.google.com/maps/dir/");
  url.searchParams.set("api", "1");
  url.searchParams.set("travelmode", "driving");

  if (
    params.origin &&
    Number.isFinite(params.origin.lat) &&
    Number.isFinite(params.origin.lng)
  ) {
    url.searchParams.set("origin", `${params.origin.lat},${params.origin.lng}`);
  }

  if (
    typeof params.destLat === "number" &&
    typeof params.destLng === "number" &&
    Number.isFinite(params.destLat) &&
    Number.isFinite(params.destLng)
  ) {
    url.searchParams.set("destination", `${params.destLat},${params.destLng}`);
  } else if (params.queryFallback) {
    url.searchParams.set("destination", params.queryFallback);
  }

  if (params.placeId && !params.placeId.startsWith("fallback_")) {
    url.searchParams.set("destination_place_id", params.placeId);
  }

  return url.toString();
}
