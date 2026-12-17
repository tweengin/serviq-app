"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  APIProvider,
  AdvancedMarker,
  Map as GoogleMap,
  Pin,
  useMap,
  useMapsLibrary,
} from "@vis.gl/react-google-maps";
import {
  Compass,
  ExternalLink,
  LocateFixed,
  MapPin,
  Navigation,
  Phone,
  Route as RouteIcon,
  Search,
  ShieldCheck,
  Star,
  Wrench,
} from "lucide-react";
import {
  buildFreeGoogleMapsDirUrl,
  formatDistanceKm,
  haversineKm,
  type LatLngPoint,
} from "@/lib/geo";

interface NearbyShopItem {
  id: string;
  displayName: string;
  formattedAddress: string;
  location: LatLngPoint;
  businessStatus: string | null;
  googleMapsUri: string | null;
  placeRef: google.maps.places.Place;
}

interface ShopDetailInfo {
  nationalPhoneNumber: string | null;
  rating: number | null;
  userRatingCount: number | null;
  openNow: boolean | null;
}

interface AutocompleteOption {
  id: string;
  text: string;
  prediction: google.maps.places.PlacePrediction;
}

interface RouteSummary {
  shopId: string;
  shopName: string;
  distanceLabel: string;
  durationLabel: string;
}

export interface ExternalRouteTarget {
  id: string;
  name: string;
  location: LatLngPoint | null;
  addressQuery: string;
  requestKey: number;
}

const DEFAULT_ISTANBUL_CENTER: LatLngPoint = { lat: 41.0082, lng: 28.9784 };

function NearbyMapInner({
  initialOrigin,
  memberPlaceIds,
  enableInAppRoute,
  externalRouteTarget,
}: {
  initialOrigin: LatLngPoint;
  memberPlaceIds: string[];
  enableInAppRoute: boolean;
  externalRouteTarget?: ExternalRouteTarget | null;
}) {
  const map = useMap("serviq-nearby-map");
  const placesLib = useMapsLibrary("places");
  const routesLib = useMapsLibrary("routes");

  const cameraCenterRef = useRef<LatLngPoint>(initialOrigin);
  const memberSetRef = useRef<Set<string>>(new Set(memberPlaceIds));
  const detailCacheRef = useRef<globalThis.Map<string, ShopDetailInfo>>(
    new globalThis.Map()
  );
  const sessionTokenRef =
    useRef<google.maps.places.AutocompleteSessionToken | null>(null);
  const polylinesRef = useRef<google.maps.Polyline[]>([]);
  const autoSearchDoneRef = useRef(false);
  const lastExternalRouteKeyRef = useRef<number>(0);

  const [origin, setOrigin] = useState<LatLngPoint>(initialOrigin);
  const [shops, setShops] = useState<NearbyShopItem[]>([]);
  const [externalPin, setExternalPin] = useState<{
    name: string;
    location: LatLngPoint;
  } | null>(null);
  const [selectedShopId, setSelectedShopId] = useState<string | null>(null);
  const [detailsById, setDetailsById] = useState<Record<string, ShopDetailInfo>>(
    {}
  );
  const [loadingDetailId, setLoadingDetailId] = useState<string | null>(null);
  const [searching, setSearching] = useState(false);
  const [routingShopId, setRoutingShopId] = useState<string | null>(null);
  const [routeSummary, setRouteSummary] = useState<RouteSummary | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Session-tokenized AutocompleteSuggestion state (300ms debounced)
  const [areaInput, setAreaInput] = useState("");
  const [suggestions, setSuggestions] = useState<AutocompleteOption[]>([]);

  useEffect(() => {
    memberSetRef.current = new Set(memberPlaceIds);
  }, [memberPlaceIds]);

  const clearPolylines = useCallback(() => {
    for (const poly of polylinesRef.current) {
      poly.setMap(null);
    }
    polylinesRef.current = [];
  }, []);

  useEffect(() => {
    return () => {
      clearPolylines();
    };
  }, [clearPolylines]);

  // Trigger ONLY on explicit user action (or once on initial mount with user's origin)
  const runNearbySearch = useCallback(
    async (center: LatLngPoint) => {
      if (!placesLib) return;
      setSearching(true);
      setError(null);
      clearPolylines();
      setRouteSummary(null);

      try {
        const { places } = await placesLib.Place.searchNearby({
          includedTypes: ["car_repair"],
          rankPreference: placesLib.SearchNearbyRankPreference.DISTANCE,
          maxResultCount: 8,
          language: "tr",
          region: "tr",
          locationRestriction: {
            center,
            radius: 10000,
          },
          // Strictly Pro SKU fields (NO rating, hours, phone, or reviews in batch!)
          fields: [
            "id",
            "displayName",
            "formattedAddress",
            "location",
            "businessStatus",
            "googleMapsURI",
          ],
        });

        const mapped: NearbyShopItem[] = [];
        for (const p of places ?? []) {
          const id = p.id;
          const loc = p.location;
          if (!id || !loc || memberSetRef.current.has(id)) continue;
          mapped.push({
            id,
            displayName: p.displayName ?? "Oto Servis",
            formattedAddress: p.formattedAddress ?? "",
            location: { lat: loc.lat(), lng: loc.lng() },
            businessStatus: p.businessStatus ? String(p.businessStatus) : null,
            googleMapsUri: p.googleMapsURI ?? null,
            placeRef: p,
          });
        }

        setShops(mapped);
        setSelectedShopId(mapped[0]?.id ?? null);
        setStatusMessage(
          mapped.length > 0
            ? `En yakın ${mapped.length} oto servis listelendi (Pro SKU kota korumalı).`
            : "Bu bölgede 10 km içinde harici oto servis bulunamadı."
        );
      } catch {
        setError(
          "Yakın servis araması yapılamadı. Google Cloud API anahtarı ve Places API (New) iznini kontrol edin."
        );
      } finally {
        setSearching(false);
      }
    },
    [placesLib, clearPolylines]
  );

  // Initial search runs once when Places library becomes ready
  useEffect(() => {
    if (!placesLib || autoSearchDoneRef.current) return;
    autoSearchDoneRef.current = true;
    void runNearbySearch(initialOrigin);
  }, [placesLib, initialOrigin, runNearbySearch]);

  // 300ms debounced AutocompleteSuggestion with AutocompleteSessionToken
  useEffect(() => {
    if (!placesLib) return;
    const trimmed = areaInput.trim();
    if (trimmed.length < 3) {
      setSuggestions([]);
      return;
    }

    const timer = window.setTimeout(async () => {
      try {
        if (!sessionTokenRef.current) {
          sessionTokenRef.current = new placesLib.AutocompleteSessionToken();
        }
        const { suggestions: raw } =
          await placesLib.AutocompleteSuggestion.fetchAutocompleteSuggestions({
            input: trimmed,
            sessionToken: sessionTokenRef.current,
            includedRegionCodes: ["tr"],
            language: "tr",
            region: "tr",
          });

        const parsed: AutocompleteOption[] = [];
        for (const s of raw ?? []) {
          const pred = s.placePrediction;
          if (!pred?.placeId) continue;
          parsed.push({
            id: pred.placeId,
            text: pred.text?.text ?? pred.mainText?.text ?? "",
            prediction: pred,
          });
        }
        setSuggestions(parsed.slice(0, 5));
      } catch {
        setSuggestions([]);
      }
    }, 300);

    return () => window.clearTimeout(timer);
  }, [areaInput, placesLib]);

  async function handleSelectSuggestion(option: AutocompleteOption) {
    setSuggestions([]);
    setAreaInput(option.text);
    setError(null);
    try {
      const place = option.prediction.toPlace();
      await place.fetchFields({ fields: ["location"] });
      sessionTokenRef.current = null;
      if (place.location) {
        const nextCenter = {
          lat: place.location.lat(),
          lng: place.location.lng(),
        };
        setOrigin(nextCenter);
        cameraCenterRef.current = nextCenter;
        map?.panTo(nextCenter);
        map?.setZoom(13);
        await runNearbySearch(nextCenter);
      }
    } catch {
      setError("Seçilen konum yüklenemedi.");
    }
  }

  function handleLocateAndSearch() {
    setError(null);
    if (!navigator.geolocation) {
      setError("Tarayıcınız konum servisini desteklemiyor.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const next = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setOrigin(next);
        cameraCenterRef.current = next;
        map?.panTo(next);
        map?.setZoom(13);
        void runNearbySearch(next);
      },
      () => {
        setError(
          "Konum izni alınamadı. Yukarıdan ilçe/bölge yazıp seçerek arayabilirsiniz."
        );
      },
      { timeout: 6000 }
    );
  }

  async function handleFetchShopDetails(shop: NearbyShopItem) {
    const cached = detailCacheRef.current.get(shop.id);
    if (cached) {
      setDetailsById((prev) => ({ ...prev, [shop.id]: cached }));
      return;
    }

    setLoadingDetailId(shop.id);
    setError(null);
    try {
      // On-demand single-place fetch ONLY (Enterprise SKU protected)
      await shop.placeRef.fetchFields({
        fields: [
          "nationalPhoneNumber",
          "rating",
          "userRatingCount",
          "regularOpeningHours",
        ],
      });

      const hours = shop.placeRef.regularOpeningHours as
        | { isOpen?: () => boolean }
        | undefined;
      const openNow =
        hours && typeof hours.isOpen === "function" ? hours.isOpen() : null;

      const info: ShopDetailInfo = {
        nationalPhoneNumber: shop.placeRef.nationalPhoneNumber ?? null,
        rating:
          typeof shop.placeRef.rating === "number"
            ? shop.placeRef.rating
            : null,
        userRatingCount:
          typeof shop.placeRef.userRatingCount === "number"
            ? shop.placeRef.userRatingCount
            : null,
        openNow,
      };

      detailCacheRef.current.set(shop.id, info);
      setDetailsById((prev) => ({ ...prev, [shop.id]: info }));
    } catch {
      setError("Servis iletişim/puan detayları şu anda alınamadı.");
    } finally {
      setLoadingDetailId(null);
    }
  }

  async function handleComputeInAppRoute(shop: NearbyShopItem) {
    if (!enableInAppRoute || !routesLib || !map) return;
    setRoutingShopId(shop.id);
    setSelectedShopId(shop.id);
    setError(null);
    clearPolylines();

    try {
      // Essentials tier (10.000/mo free): NO traffic routingPreference!
      const { routes } = await routesLib.Route.computeRoutes({
        origin,
        destination: shop.location,
        travelMode: "DRIVING",
        fields: ["path", "distanceMeters", "durationMillis", "viewport"],
      });

      const primaryRoute = routes?.[0];
      if (!primaryRoute) {
        setError("Bu hedef için rota hesaplanamadı.");
        return;
      }

      const polylines = primaryRoute.createPolylines({
        polylineOptions: {
          strokeColor: "#2457E6",
          strokeWeight: 5,
          strokeOpacity: 0.9,
        },
      });
      for (const poly of polylines) {
        poly.setMap(map);
      }
      polylinesRef.current = polylines;

      if (primaryRoute.viewport) {
        map.fitBounds(primaryRoute.viewport, 48);
      }

      const distKm = ((primaryRoute.distanceMeters ?? 0) / 1000).toFixed(1);
      const mins = Math.max(
        1,
        Math.round((primaryRoute.durationMillis ?? 0) / 60000)
      );

      setRouteSummary({
        shopId: shop.id,
        shopName: shop.displayName,
        distanceLabel: `${distKm.replace(".", ",")} km`,
        durationLabel: `~${mins} dk`,
      });
    } catch {
      setError(
        "Uygulama içi rota çizilemedi. Sınırsız ücretsiz Google Maps yol tarifi butonunu kullanabilirsiniz."
      );
    } finally {
      setRoutingShopId(null);
    }
  }

  // Trigger in-app route when user clicks "Haritada Rota Çiz" on a PRO card above
  useEffect(() => {
    if (
      !externalRouteTarget ||
      !enableInAppRoute ||
      !routesLib ||
      !map ||
      externalRouteTarget.requestKey === lastExternalRouteKeyRef.current
    ) {
      return;
    }

    lastExternalRouteKeyRef.current = externalRouteTarget.requestKey;
    const target = externalRouteTarget;

    void (async () => {
      setError(null);
      clearPolylines();
      try {
        const destination: LatLngPoint | string =
          target.location ?? target.addressQuery;

        const { routes } = await routesLib.Route.computeRoutes({
          origin,
          destination,
          travelMode: "DRIVING",
          fields: ["path", "distanceMeters", "durationMillis", "viewport"],
        });

        const primaryRoute = routes?.[0];
        if (!primaryRoute) {
          setError("Bu servis için uygulama içi rota hesaplanamadı.");
          return;
        }

        const polylines = primaryRoute.createPolylines({
          polylineOptions: {
            strokeColor: "#2457E6",
            strokeWeight: 5,
            strokeOpacity: 0.9,
          },
        });
        for (const poly of polylines) {
          poly.setMap(map);
        }
        polylinesRef.current = polylines;

        const pathPoints = primaryRoute.path;
        const lastPt =
          pathPoints && pathPoints.length > 0
            ? pathPoints[pathPoints.length - 1]
            : null;
        const pinLocation =
          target.location ??
          (lastPt ? { lat: lastPt.lat, lng: lastPt.lng } : null);
        if (pinLocation) {
          setExternalPin({ name: target.name, location: pinLocation });
        }

        if (primaryRoute.viewport) {
          map.fitBounds(primaryRoute.viewport, 48);
        }

        const distKm = ((primaryRoute.distanceMeters ?? 0) / 1000).toFixed(1);
        const mins = Math.max(
          1,
          Math.round((primaryRoute.durationMillis ?? 0) / 60000)
        );
        setRouteSummary({
          shopId: target.id,
          shopName: target.name,
          distanceLabel: `${distKm.replace(".", ",")} km`,
          durationLabel: `~${mins} dk`,
        });
      } catch {
        setError(
          "Uygulama içi rota çizilemedi. Servis kartındaki Yol Tarifi (Ücretsiz) butonunu kullanabilirsiniz."
        );
      }
    })();
  }, [externalRouteTarget, enableInAppRoute, routesLib, map, origin, clearPolylines]);

  return (
    <div className="space-y-4">
      {/* Location Picker & Manual Search Triggers (NEVER searches on map pan) */}
      <div className="grid gap-2.5 sm:grid-cols-12">
        <div className="relative sm:col-span-6">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-muted" />
          <input
            type="text"
            value={areaInput}
            onChange={(e) => setAreaInput(e.target.value)}
            placeholder="Konum veya sanayi bölgesi ara (örn. Bostancı Oto Sanayi)"
            className="min-h-12 w-full rounded-xl border border-slate-300 bg-white pl-10 pr-3.5 text-xs font-semibold text-navy focus:border-electric focus:outline-none sm:text-sm"
          />
          {suggestions.length > 0 && (
            <ul className="absolute z-20 mt-1 max-h-52 w-full overflow-auto rounded-2xl border border-slate-200 bg-white p-1.5 shadow-lg">
              {suggestions.map((opt) => (
                <li key={opt.id}>
                  <button
                    type="button"
                    onClick={() => handleSelectSuggestion(opt)}
                    className="flex min-h-10 w-full items-center gap-2 rounded-xl px-3 text-left text-xs font-semibold text-navy hover:bg-cloud"
                  >
                    <MapPin className="h-3.5 w-3.5 shrink-0 text-electric" />
                    <span className="truncate">{opt.text}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="flex flex-wrap gap-2 sm:col-span-6">
          <button
            type="button"
            disabled={searching}
            onClick={handleLocateAndSearch}
            className="inline-flex min-h-12 flex-1 items-center justify-center gap-1.5 rounded-xl bg-electric px-3.5 text-xs font-extrabold text-white transition hover:bg-electric-dark disabled:opacity-60"
          >
            <LocateFixed className="h-4 w-4" />
            Konumuma Göre Bul
          </button>

          <button
            type="button"
            disabled={searching}
            onClick={() => {
              const target = cameraCenterRef.current;
              setOrigin(target);
              void runNearbySearch(target);
            }}
            className="inline-flex min-h-12 items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 text-xs font-extrabold text-navy transition hover:border-electric disabled:opacity-60"
          >
            <Compass className="h-4 w-4 text-electric" />
            {searching ? "Aranıyor..." : "Bu Bölgede Ara"}
          </button>
        </div>
      </div>

      {statusMessage && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-digital-green/30 bg-digital-green/10 px-4 py-2 text-xs font-bold text-navy">
          <span>{statusMessage}</span>
          <span className="text-[11px] font-semibold text-slate-muted">
            Maks. 8 sonuç • Haversine mesafe (ücretsiz)
          </span>
        </div>
      )}

      {routeSummary && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-electric/35 bg-electric/10 px-4 py-2.5 text-xs font-extrabold text-navy">
          <span className="inline-flex items-center gap-1.5">
            <RouteIcon className="h-4 w-4 text-electric" />
            Rota: {routeSummary.shopName}
          </span>
          <span className="rounded-full bg-white px-3 py-1 text-electric">
            {routeSummary.distanceLabel} • {routeSummary.durationLabel}
          </span>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-bold text-red-700">
          {error}
        </div>
      )}

      {/* Interactive Map Canvas */}
      <div className="h-72 w-full overflow-hidden rounded-2xl border border-slate-200 bg-cloud sm:h-80">
        <GoogleMap
          id="serviq-nearby-map"
          mapId="DEMO_MAP_ID"
          defaultCenter={initialOrigin}
          defaultZoom={13}
          gestureHandling="greedy"
          disableDefaultUI={false}
          onCameraChanged={(ev) => {
            cameraCenterRef.current = ev.detail.center;
          }}
        >
          {/* User Origin Marker */}
          <AdvancedMarker position={origin} title="Konumunuz">
            <Pin
              background="#13B88A"
              borderColor="#0A7C5C"
              glyphColor="#FFFFFF"
            />
          </AdvancedMarker>

          {/* Selected PRO Member Destination Pin (if routed from above) */}
          {externalPin && (
            <AdvancedMarker position={externalPin.location} title={externalPin.name}>
              <Pin
                background="#101A2B"
                borderColor="#FFFFFF"
                glyphColor="#FFFFFF"
              />
            </AdvancedMarker>
          )}

          {/* Discovered Repair Shops */}
          {shops.map((shop) => {
            const isSelected = selectedShopId === shop.id;
            return (
              <AdvancedMarker
                key={shop.id}
                position={shop.location}
                title={shop.displayName}
                onClick={() => setSelectedShopId(shop.id)}
              >
                <Pin
                  background={isSelected ? "#101A2B" : "#2457E6"}
                  borderColor="#FFFFFF"
                  glyphColor="#FFFFFF"
                />
              </AdvancedMarker>
            );
          })}
        </GoogleMap>
      </div>

      {/* 8 Quota-Optimized Repair Shop Cards */}
      {shops.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2">
          {shops.map((shop) => {
            const distLabel = formatDistanceKm(
              haversineKm(origin, shop.location)
            );
            const detail = detailsById[shop.id];
            const isSelected = selectedShopId === shop.id;
            const freeDirUrl = buildFreeGoogleMapsDirUrl({
              origin,
              destLat: shop.location.lat,
              destLng: shop.location.lng,
              placeId: shop.id,
            });

            return (
              <div
                key={shop.id}
                onClick={() => {
                  setSelectedShopId(shop.id);
                  map?.panTo(shop.location);
                }}
                className={`flex cursor-pointer flex-col justify-between gap-3 rounded-2xl border p-4 transition ${
                  isSelected
                    ? "border-electric bg-electric/5 shadow-xs"
                    : "border-slate-200 bg-white hover:border-electric/50"
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-sm font-extrabold text-navy">
                      {shop.displayName}
                    </h3>
                    <span className="shrink-0 rounded-full bg-navy px-2.5 py-0.5 text-[11px] font-extrabold text-white">
                      {distLabel}
                    </span>
                  </div>
                  <p className="mt-1 text-xs font-medium text-slate-muted">
                    {shop.formattedAddress}
                  </p>
                </div>

                {detail && (
                  <div className="space-y-1 rounded-xl border border-slate-100 bg-cloud p-2.5 text-xs">
                    <p className="font-bold text-navy">
                      Tel: {detail.nationalPhoneNumber ?? "Paylaşılmamış"}
                    </p>
                    <p className="inline-flex items-center gap-1.5 font-semibold text-slate-muted">
                      <Star className="h-3.5 w-3.5 fill-amber-warn text-amber-warn" />
                      {detail.rating !== null
                        ? `${detail.rating} (${detail.userRatingCount ?? 0} yorum)`
                        : "Puan yok"}
                      {detail.openNow !== null
                        ? detail.openNow
                          ? " • Şu an açık"
                          : " • Kapalı"
                        : ""}
                    </p>
                  </div>
                )}

                <div
                  className="flex flex-wrap gap-2"
                  onClick={(e) => e.stopPropagation()}
                >
                  {!detail && (
                    <button
                      type="button"
                      disabled={loadingDetailId === shop.id}
                      onClick={() => handleFetchShopDetails(shop)}
                      className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-cloud px-3 text-[11px] font-bold text-navy transition hover:border-electric"
                    >
                      <Phone className="h-3.5 w-3.5 text-electric" />
                      {loadingDetailId === shop.id
                        ? "Yükleniyor..."
                        : "Telefon / Detay Göster"}
                    </button>
                  )}

                  {enableInAppRoute && (
                    <button
                      type="button"
                      disabled={routingShopId === shop.id}
                      onClick={() => handleComputeInAppRoute(shop)}
                      className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-electric px-3 text-[11px] font-extrabold text-white transition hover:bg-electric-dark disabled:opacity-60"
                    >
                      <RouteIcon className="h-3.5 w-3.5" />
                      {routingShopId === shop.id
                        ? "Rota..."
                        : "Haritada Rota Çiz"}
                    </button>
                  )}

                  <a
                    href={freeDirUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-digital-green/40 bg-digital-green/10 px-3 text-[11px] font-extrabold text-navy transition hover:bg-digital-green/20"
                  >
                    <Navigation className="h-3.5 w-3.5 text-digital-green" />
                    Yol Tarifi (Ücretsiz)
                    <ExternalLink className="h-3 w-3" />
                  </a>

                  <Link
                    href={`/araclarim?placeId=${encodeURIComponent(shop.id)}`}
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-[11px] font-bold text-navy transition hover:border-electric"
                  >
                    <Wrench className="h-3.5 w-3.5 text-electric" />
                    Aracıma Bağla
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function NearbyServiceMapPanel({
  apiKey,
  memberPlaceIds,
  enableInAppRoute,
  externalRouteTarget,
}: {
  apiKey: string;
  memberPlaceIds: string[];
  enableInAppRoute: boolean;
  externalRouteTarget?: ExternalRouteTarget | null;
}) {
  const [mapMounted, setMapMounted] = useState(false);
  const [origin, setOrigin] = useState<LatLngPoint>(DEFAULT_ISTANBUL_CENTER);
  const [locating, setLocating] = useState(false);
  const [geoNotice, setGeoNotice] = useState<string | null>(null);
  const handledExternalKeyRef = useRef<number>(0);

  useEffect(() => {
    if (
      !externalRouteTarget ||
      !apiKey ||
      externalRouteTarget.requestKey === handledExternalKeyRef.current
    ) {
      return;
    }
    handledExternalKeyRef.current = externalRouteTarget.requestKey;
    if (!mapMounted) {
      if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            setOrigin({ lat: pos.coords.latitude, lng: pos.coords.longitude });
            setMapMounted(true);
          },
          () => {
            setMapMounted(true);
          },
          { timeout: 4000 }
        );
      } else {
        setMapMounted(true);
      }
    }
  }, [externalRouteTarget, apiKey, mapMounted]);

  function openWithGeolocation() {
    setGeoNotice(null);
    if (!navigator.geolocation) {
      setGeoNotice(
        "Konum desteği kapalı — harita İstanbul merkezli açıldı, bölge arayabilirsiniz."
      );
      setMapMounted(true);
      return;
    }

    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setOrigin({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setLocating(false);
        setMapMounted(true);
      },
      () => {
        setGeoNotice(
          "Konum izni alınamadı — harita üzerinden ilçe/bölge seçebilirsiniz."
        );
        setLocating(false);
        setMapMounted(true);
      },
      { timeout: 6000 }
    );
  }

  return (
    <section
      id="yakin-harita"
      className="space-y-4 rounded-3xl border border-electric/25 bg-white p-5 shadow-sm sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-digital-green/15 px-3 py-1 text-[11px] font-extrabold text-navy">
            <ShieldCheck className="h-3.5 w-3.5 text-digital-green" />
            Maksimum Ücretsiz Kota Korumalı Harita &amp; Rota
          </span>
          <h2 className="mt-2 text-base font-extrabold text-navy sm:text-lg">
            Yakınımdaki Oto Servisler ve Rota
          </h2>
          <p className="text-xs font-medium text-slate-muted">
            Yalnızca siz arama istediğinde çalışır; kaydırmalarda kota
            harcanmaz. Haversine mesafe ve Google Maps yol tarifi sınırsız
            ücretsizdir.
          </p>
        </div>

        {!mapMounted && apiKey && (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={locating}
              onClick={openWithGeolocation}
              className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-electric px-4 text-xs font-extrabold text-white shadow-sm transition hover:bg-electric-dark disabled:opacity-60"
            >
              <LocateFixed className="h-4 w-4" />
              {locating
                ? "Konum Alınıyor..."
                : "Konumuma Göre Haritada Bul"}
            </button>
            <button
              type="button"
              onClick={() => setMapMounted(true)}
              className="inline-flex min-h-12 items-center gap-2 rounded-xl border border-slate-200 bg-cloud px-4 text-xs font-bold text-navy transition hover:border-electric"
            >
              <MapPin className="h-4 w-4 text-electric" />
              Haritayı Aç
            </button>
          </div>
        )}
      </div>

      {geoNotice && (
        <p className="text-xs font-semibold text-slate-muted">{geoNotice}</p>
      )}

      {!apiKey ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-cloud p-4 text-xs font-medium text-slate-700">
          Canlı etkileşimli Google Harita ve uygulama içi rota çizimi için{" "}
          <code className="rounded bg-white px-1.5 py-0.5 font-mono font-bold text-navy">
            .env
          </code>{" "}
          dosyasına domain kısıtlı{" "}
          <code className="rounded bg-white px-1.5 py-0.5 font-mono font-bold text-navy">
            NEXT_PUBLIC_GOOGLE_MAPS_API_KEY
          </code>{" "}
          ekleyebilirsiniz. Anahtar yokken aşağıdaki bölgesel servis listesi ve
          ücretsiz Google Maps yol tarifi çalışmaya devam eder.
        </div>
      ) : mapMounted ? (
        <APIProvider apiKey={apiKey} language="tr" region="TR">
          <NearbyMapInner
            initialOrigin={origin}
            memberPlaceIds={memberPlaceIds}
            enableInAppRoute={enableInAppRoute}
            externalRouteTarget={externalRouteTarget}
          />
        </APIProvider>
      ) : null}
    </section>
  );
}
