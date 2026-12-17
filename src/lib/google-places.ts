import "server-only";

export interface ExternalPlaceSummary {
  placeId: string;
  name: string;
  formattedAddress: string;
  latitude: number | null;
  longitude: number | null;
  googleMapsUri: string | null;
  source: "google_places" | "local_fallback";
}

export interface ExternalPlaceEnterpriseDetails {
  placeId: string;
  phone: string | null;
  rating: number | null;
  userRatingCount: number | null;
  openNow: boolean | null;
  googleMapsUri: string | null;
  source: "google_places" | "local_fallback";
}

interface CacheEntry<T> {
  expiresAt: number;
  value: T;
}

const NEARBY_TTL_MS = 10 * 60 * 1000;
const DETAIL_TTL_MS = 30 * 60 * 1000;

const nearbyCache = new Map<string, CacheEntry<ExternalPlaceSummary[]>>();
const detailCache = new Map<string, CacheEntry<ExternalPlaceEnterpriseDetails>>();

const FALLBACK_PLACES: Array<
  ExternalPlaceSummary & {
    cityHint: string;
    phone: string;
    rating: number;
    userRatingCount: number;
    openNow: boolean;
  }
> = [
  {
    placeId: "fallback_kadikoy_oto_1",
    name: "Marmara Oto Tamir & Bakım",
    formattedAddress: "Hasanpaşa Mah. Kurbağalıdere Cad. No:34 Kadıköy/İstanbul",
    cityHint: "istanbul",
    latitude: 40.9918,
    longitude: 29.0372,
    googleMapsUri: "https://maps.google.com/?q=Kadikoy+Istanbul+Oto+Servis",
    source: "local_fallback",
    phone: "+90 216 330 44 10",
    rating: 4.5,
    userRatingCount: 112,
    openNow: true,
  },
  {
    placeId: "fallback_bostanci_oto_2",
    name: "Bostancı Sanayi Uzman Servis",
    formattedAddress: "Bostancı Oto Sanayi Sitesi B Blok No:18 Ataşehir/İstanbul",
    cityHint: "istanbul",
    latitude: 40.9642,
    longitude: 29.1045,
    googleMapsUri: "https://maps.google.com/?q=Bostanci+Oto+Sanayi+Istanbul",
    source: "local_fallback",
    phone: "+90 216 575 21 80",
    rating: 4.3,
    userRatingCount: 84,
    openNow: true,
  },
  {
    placeId: "fallback_ankara_sasmaz_3",
    name: "Başkent Şaşmaz Oto Servis",
    formattedAddress: "Şaşmaz Oto Sanayi 2544. Sok. No:12 Etimesgut/Ankara",
    cityHint: "ankara",
    latitude: 39.9412,
    longitude: 32.7248,
    googleMapsUri: "https://maps.google.com/?q=Sasmaz+Oto+Sanayi+Ankara",
    source: "local_fallback",
    phone: "+90 312 278 19 40",
    rating: 4.6,
    userRatingCount: 147,
    openNow: true,
  },
];

function getFallbackPlaces(
  city?: string,
  excludePlaceIds: string[] = []
): ExternalPlaceSummary[] {
  const excluded = new Set(excludePlaceIds);
  const cityLower = city?.toLocaleLowerCase("tr-TR") ?? "";
  const filtered = FALLBACK_PLACES.filter((p) => {
    if (excluded.has(p.placeId)) return false;
    if (!cityLower) return true;
    return (
      p.formattedAddress.toLocaleLowerCase("tr-TR").includes(cityLower) ||
      p.cityHint.includes(cityLower)
    );
  });

  const list = filtered.length > 0 ? filtered : FALLBACK_PLACES.filter((p) => !excluded.has(p.placeId));
  return list.map(({ placeId, name, formattedAddress, latitude, longitude, googleMapsUri, source }) => ({
    placeId,
    name,
    formattedAddress,
    latitude,
    longitude,
    googleMapsUri,
    source,
  }));
}

/**
 * Quota-controlled Google Places API (New) list query:
 * Requests ONLY Pro-tier fields (no Enterprise phone/rating until user clicks).
 */
export async function searchNearbyNonMemberPlaces(params: {
  lat?: number | null;
  lng?: number | null;
  city?: string;
  district?: string;
  excludePlaceIds?: string[];
}): Promise<{ places: ExternalPlaceSummary[]; source: "google_places" | "local_fallback" }> {
  const apiKey = process.env.GOOGLE_PLACES_API_KEY?.trim();
  const exclude = params.excludePlaceIds ?? [];
  const excludedSet = new Set(exclude);

  if (!apiKey) {
    const places = getFallbackPlaces(params.city, exclude);
    return { places, source: "local_fallback" };
  }

  const cacheKey = `${params.lat?.toFixed(2) ?? ""}:${params.lng?.toFixed(2) ?? ""}:${params.city ?? ""}:${params.district ?? ""}`;
  const cached = nearbyCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return {
      places: cached.value.filter((p) => !excludedSet.has(p.placeId)),
      source: "google_places",
    };
  }

  try {
    const hasCoords =
      typeof params.lat === "number" &&
      typeof params.lng === "number" &&
      Number.isFinite(params.lat) &&
      Number.isFinite(params.lng);

    const endpoint = hasCoords
      ? "https://places.googleapis.com/v1/places:searchNearby"
      : "https://places.googleapis.com/v1/places:searchText";

    const requestBody = hasCoords
      ? {
          includedTypes: ["car_repair"],
          rankPreference: "DISTANCE",
          maxResultCount: 8,
          languageCode: "tr",
          locationRestriction: {
            circle: {
              center: { latitude: params.lat, longitude: params.lng },
              radius: 10000.0,
            },
          },
        }
      : {
          textQuery: `${params.district ?? ""} ${params.city ?? "İstanbul"} oto tamir servis`.trim(),
          maxResultCount: 8,
          languageCode: "tr",
        };

    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": apiKey,
        // Strictly Pro-tier FieldMask (cost-controlled)
        "X-Goog-FieldMask":
          "places.id,places.displayName,places.formattedAddress,places.location,places.businessStatus,places.googleMapsURI",
      },
      body: JSON.stringify(requestBody),
      signal: AbortSignal.timeout(5000),
    });

    if (!res.ok) {
      const places = getFallbackPlaces(params.city, exclude);
      return { places, source: "local_fallback" };
    }

    const json = (await res.json()) as {
      places?: Array<{
        id?: string;
        displayName?: { text?: string };
        formattedAddress?: string;
        location?: { latitude?: number; longitude?: number };
        googleMapsUri?: string;
      }>;
    };

    const mapped: ExternalPlaceSummary[] = (json.places ?? [])
      .filter((p) => p.id && p.displayName?.text)
      .map((p) => ({
        placeId: p.id as string,
        name: p.displayName?.text ?? "Oto Servis",
        formattedAddress: p.formattedAddress ?? "",
        latitude: p.location?.latitude ?? null,
        longitude: p.location?.longitude ?? null,
        googleMapsUri: p.googleMapsUri ?? null,
        source: "google_places",
      }));

    nearbyCache.set(cacheKey, {
      expiresAt: Date.now() + NEARBY_TTL_MS,
      value: mapped,
    });

    return {
      places: mapped.filter((p) => !excludedSet.has(p.placeId)),
      source: "google_places",
    };
  } catch {
    const places = getFallbackPlaces(params.city, exclude);
    return { places, source: "local_fallback" };
  }
}

/**
 * On-demand Enterprise FieldMask fetch (called ONLY when user clicks a place card).
 */
export async function getPlaceEnterpriseDetails(
  placeId: string
): Promise<ExternalPlaceEnterpriseDetails> {
  const fallbackMatch = FALLBACK_PLACES.find((p) => p.placeId === placeId);
  const apiKey = process.env.GOOGLE_PLACES_API_KEY?.trim();

  if (fallbackMatch || !apiKey || placeId.startsWith("fallback_")) {
    return {
      placeId,
      phone: fallbackMatch?.phone ?? "+90 216 555 00 00",
      rating: fallbackMatch?.rating ?? 4.4,
      userRatingCount: fallbackMatch?.userRatingCount ?? 64,
      openNow: fallbackMatch?.openNow ?? true,
      googleMapsUri: fallbackMatch?.googleMapsUri ?? null,
      source: "local_fallback",
    };
  }

  const cached = detailCache.get(placeId);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.value;
  }

  try {
    const res = await fetch(
      `https://places.googleapis.com/v1/places/${encodeURIComponent(placeId)}?languageCode=tr`,
      {
        headers: {
          "X-Goog-Api-Key": apiKey,
          "X-Goog-FieldMask":
            "id,nationalPhoneNumber,rating,userRatingCount,regularOpeningHours.openNow,googleMapsUri",
        },
        signal: AbortSignal.timeout(5000),
      }
    );

    if (!res.ok) {
      throw new Error(`Places detail status ${res.status}`);
    }

    const data = (await res.json()) as {
      nationalPhoneNumber?: string;
      rating?: number;
      userRatingCount?: number;
      regularOpeningHours?: { openNow?: boolean };
      googleMapsUri?: string;
    };

    const details: ExternalPlaceEnterpriseDetails = {
      placeId,
      phone: data.nationalPhoneNumber ?? null,
      rating: data.rating ?? null,
      userRatingCount: data.userRatingCount ?? null,
      openNow: data.regularOpeningHours?.openNow ?? null,
      googleMapsUri: data.googleMapsUri ?? null,
      source: "google_places",
    };

    detailCache.set(placeId, {
      expiresAt: Date.now() + DETAIL_TTL_MS,
      value: details,
    });

    return details;
  } catch {
    return {
      placeId,
      phone: null,
      rating: null,
      userRatingCount: null,
      openNow: null,
      googleMapsUri: null,
      source: "local_fallback",
    };
  }
}
