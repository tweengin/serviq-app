"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  LocateFixed,
  MapPin,
  Megaphone,
  MessageSquare,
  Navigation,
  Phone,
  Route as RouteIcon,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Star,
  Wrench,
} from "lucide-react";
import type { DirectoryPayload, DirectoryServiceCard } from "@/lib/directory";
import type { ExternalPlaceEnterpriseDetails } from "@/lib/google-places";
import { buildFreeGoogleMapsDirUrl } from "@/lib/geo";
import { getDistrictsByCity, TR_CITIES } from "@/data/tr-locations";
import {
  NearbyServiceMapPanel,
  type ExternalRouteTarget,
} from "@/components/directory/NearbyServiceMapPanel";

export function ServiceDirectoryClient({
  initialData,
  mapsApiKey = "",
  enableInAppRoute = false,
}: {
  initialData: DirectoryPayload;
  mapsApiKey?: string;
  enableInAppRoute?: boolean;
}) {
  const router = useRouter();
  const [data, setData] = useState<DirectoryPayload>(initialData);
  const [city, setCity] = useState("");
  const [district, setDistrict] = useState("");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [geoNotice, setGeoNotice] = useState<string | null>(null);
  const availableDistricts = city ? getDistrictsByCity(city) : [];

  const [placeDetails, setPlaceDetails] = useState<
    Record<string, ExternalPlaceEnterpriseDetails>
  >({});
  const [loadingPlaceId, setLoadingPlaceId] = useState<string | null>(null);

  const [reviewOpenId, setReviewOpenId] = useState<string | null>(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState("");
  const [reviewBusy, setReviewBusy] = useState(false);
  const [reviewFeedback, setReviewFeedback] = useState<string | null>(null);

  const [messageOpenId, setMessageOpenId] = useState<string | null>(null);
  const [msgSubject, setMsgSubject] = useState("");
  const [msgBody, setMsgBody] = useState("");
  const [msgBusy, setMsgBusy] = useState(false);
  const [msgFeedback, setMsgFeedback] = useState<string | null>(null);
  const [expandedReviewsById, setExpandedReviewsById] = useState<
    Record<string, boolean>
  >({});
  const [externalRouteTarget, setExternalRouteTarget] =
    useState<ExternalRouteTarget | null>(null);

  async function fetchDirectory(params: {
    city?: string;
    district?: string;
    q?: string;
    lat?: number;
    lng?: number;
  }) {
    setLoading(true);
    try {
      const sp = new URLSearchParams();
      if (params.city) sp.set("city", params.city);
      if (params.district) sp.set("district", params.district);
      if (params.q) sp.set("q", params.q);
      if (params.lat !== undefined && params.lng !== undefined) {
        sp.set("lat", String(params.lat));
        sp.set("lng", String(params.lng));
      }
      const res = await fetch(`/api/services/nearby?${sp.toString()}`);
      if (res.ok) {
        setData((await res.json()) as DirectoryPayload);
      }
    } finally {
      setLoading(false);
    }
  }

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    fetchDirectory({
      city: city.trim(),
      district: district.trim(),
      q: query.trim(),
    });
  }

  function handleUseGeolocation() {
    setGeoNotice(null);
    if (!navigator.geolocation) {
      setGeoNotice("Tarayıcınız konum servisini desteklemiyor.");
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGeoNotice("Konumunuza göre yakındaki servisler güncellendi.");
        fetchDirectory({
          city: city.trim(),
          district: district.trim(),
          q: query.trim(),
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        });
      },
      () => {
        setGeoNotice("Konum izni alınamadı. İl veya servis adı ile arayabilirsiniz.");
      },
      { timeout: 6000 }
    );
  }

  async function loadEnterpriseDetails(placeId: string) {
    if (placeDetails[placeId]) return;
    setLoadingPlaceId(placeId);
    try {
      const res = await fetch(
        `/api/services/places/${encodeURIComponent(placeId)}`
      );
      if (res.ok) {
        const json = await res.json();
        setPlaceDetails((prev) => ({ ...prev, [placeId]: json.details }));
      }
    } finally {
      setLoadingPlaceId(null);
    }
  }

  async function submitReview(serviceId: string) {
    setReviewFeedback(null);
    setReviewBusy(true);
    try {
      const res = await fetch(`/api/services/${serviceId}/reviews`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rating: reviewRating,
          comment: reviewComment,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setReviewFeedback(json.error ?? "Yorum eklenemedi.");
        return;
      }
      setReviewComment("");
      setReviewOpenId(null);
      setReviewFeedback("Yorumunuz kaydedildi.");
      await fetchDirectory({
        city: city.trim(),
        district: district.trim(),
        q: query.trim(),
      });
      router.refresh();
    } finally {
      setReviewBusy(false);
    }
  }

  async function submitMessage(serviceCenterId: string) {
    setMsgFeedback(null);
    setMsgBusy(true);
    try {
      const res = await fetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          serviceCenterId,
          subject: msgSubject,
          body: msgBody,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setMsgFeedback(json.error ?? "Mesaj gönderilemedi.");
        return;
      }
      setMsgSubject("");
      setMsgBody("");
      setMessageOpenId(null);
      setMsgFeedback("Mesajınız servise iletildi.");
    } finally {
      setMsgBusy(false);
    }
  }

  function renderProCard(sc: DirectoryServiceCard) {
    return (
      <div
        key={sc.id}
        className="space-y-4 rounded-3xl border-2 border-electric/30 bg-white p-5 shadow-sm sm:p-6"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-electric px-3 py-1 text-xs font-extrabold text-white">
                <Sparkles className="h-3.5 w-3.5" />
                PRO
              </span>
              {sc.isVerified && (
                <span className="inline-flex items-center gap-1 rounded-full bg-digital-green/15 px-3 py-1 text-xs font-bold text-navy">
                  <CheckCircle2 className="h-3.5 w-3.5 text-digital-green" />
                  Doğrulandı
                </span>
              )}
              {sc.avgRating !== null && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-warn/15 px-2.5 py-1 text-xs font-extrabold text-navy">
                  <Star className="h-3.5 w-3.5 fill-amber-warn text-amber-warn" />
                  {sc.avgRating} ({sc.reviewCount})
                </span>
              )}
            </div>

            <h3 className="mt-2.5 text-lg font-extrabold text-navy">
              {sc.name}
            </h3>
            <p className="text-xs font-semibold text-slate-muted">
              {sc.district}, {sc.city}
              {sc.address ? ` • ${sc.address}` : ""}
            </p>
          </div>

          {sc.phone && (
            <a
              href={`tel:${sc.phone}`}
              className="inline-flex min-h-12 items-center gap-2 rounded-xl border border-slate-200 bg-cloud px-4 text-xs font-bold text-navy transition hover:border-electric"
            >
              <Phone className="h-4 w-4 text-electric" />
              {sc.phone}
            </a>
          )}
        </div>

        {/* Active Campaigns */}
        {sc.campaigns.length > 0 && (
          <div className="space-y-2">
            {sc.campaigns.map((camp) => (
              <div
                key={camp.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-warn/40 bg-amber-warn/10 px-4 py-3"
              >
                <div className="flex items-start gap-2.5">
                  <Megaphone className="mt-0.5 h-4 w-4 shrink-0 text-amber-warn" />
                  <div>
                    <p className="text-sm font-extrabold text-navy">
                      {camp.title}
                    </p>
                    {camp.description && (
                      <p className="text-xs font-medium text-slate-muted">
                        {camp.description}
                      </p>
                    )}
                  </div>
                </div>
                <span className="rounded-full bg-amber-warn px-3 py-1 text-xs font-extrabold text-white">
                  {camp.discountBadge}
                </span>
              </div>
            ))}
          </div>
        )}

        {/* Partner Insurance Chips */}
        {sc.insurancePartners.length > 0 && (
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-muted">
              Anlaşmalı Sigorta &amp; Kasko Firmaları
            </p>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {sc.insurancePartners.map((ip) => (
                <span
                  key={ip.code}
                  className="rounded-lg border border-slate-200 bg-cloud px-2.5 py-1 text-[11px] font-bold text-navy"
                >
                  {ip.name}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Collapsible Reviews & Service Replies */}
        {sc.reviews.length > 0 && (() => {
          const isOpen = Boolean(expandedReviewsById[sc.id]);
          return (
            <div className="border-t border-slate-100 pt-3">
              <button
                type="button"
                onClick={() =>
                  setExpandedReviewsById((prev) => ({
                    ...prev,
                    [sc.id]: !isOpen,
                  }))
                }
                className="flex min-h-10 w-full items-center justify-between rounded-xl border border-slate-200 bg-cloud px-3.5 text-xs font-extrabold text-navy transition hover:border-electric"
              >
                <span>Müşteri Yorumları ({sc.reviewCount})</span>
                {isOpen ? (
                  <ChevronUp className="h-4 w-4 text-slate-muted" />
                ) : (
                  <ChevronDown className="h-4 w-4 text-slate-muted" />
                )}
              </button>

              {isOpen && (
                <div className="mt-2.5 space-y-2">
                  {sc.reviews.slice(0, 5).map((rev) => (
                    <div
                      key={rev.id}
                      className="rounded-2xl border border-slate-100 bg-cloud p-3 text-xs"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-navy">
                          {rev.authorLabel}
                        </span>
                        <span className="inline-flex items-center gap-1 font-bold text-amber-warn">
                          <Star className="h-3 w-3 fill-amber-warn" />
                          {rev.rating}/5
                        </span>
                      </div>
                      <p className="mt-1 text-slate-700">{rev.comment}</p>
                      {rev.serviceReply && (
                        <div className="mt-2 rounded-xl border-l-2 border-electric bg-white px-3 py-2">
                          <p className="text-[11px] font-bold text-electric">
                            Servis Yanıtı
                          </p>
                          <p className="text-slate-700">{rev.serviceReply}</p>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })()}

        {(() => {
          const proDirUrl = buildFreeGoogleMapsDirUrl({
            destLat: sc.latitude,
            destLng: sc.longitude,
            placeId: sc.googlePlaceId,
            queryFallback: `${sc.name} ${sc.address ?? ""} ${sc.district} ${sc.city}`.trim(),
          });

          return (
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setReviewOpenId(reviewOpenId === sc.id ? null : sc.id);
                  setMessageOpenId(null);
                }}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-bold text-navy transition hover:border-electric"
              >
                <MessageSquare className="h-4 w-4 text-electric" />
                {reviewOpenId === sc.id ? "Vazgeç" : "Yorum Yaz"}
              </button>

              <button
                type="button"
                onClick={() => {
                  setMessageOpenId(messageOpenId === sc.id ? null : sc.id);
                  setReviewOpenId(null);
                  setMsgFeedback(null);
                }}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-navy px-3.5 text-xs font-bold text-white transition hover:bg-navy-light"
              >
                <Send className="h-4 w-4" />
                {messageOpenId === sc.id ? "Vazgeç" : "Servise Mesaj Gönder"}
              </button>

              {enableInAppRoute && mapsApiKey && (
                <button
                  type="button"
                  onClick={() => {
                    const nextLoc =
                      sc.latitude !== null && sc.longitude !== null
                        ? { lat: sc.latitude, lng: sc.longitude }
                        : null;
                    setExternalRouteTarget({
                      id: sc.id,
                      name: sc.name,
                      location: nextLoc,
                      addressQuery: `${sc.name} ${sc.address ?? ""} ${sc.district} ${sc.city}`.trim(),
                      requestKey: Date.now(),
                    });
                    document
                      .getElementById("yakin-harita")
                      ?.scrollIntoView({ behavior: "smooth", block: "start" });
                  }}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-electric px-3.5 text-xs font-extrabold text-white transition hover:bg-electric-dark"
                >
                  <RouteIcon className="h-4 w-4" />
                  Haritada Rota Çiz
                </button>
              )}

              <a
                href={proDirUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-digital-green/40 bg-digital-green/10 px-3.5 text-xs font-extrabold text-navy transition hover:bg-digital-green/20"
              >
                <Navigation className="h-4 w-4 text-digital-green" />
                Yol Tarifi (Ücretsiz)
                <ExternalLink className="h-3 w-3" />
              </a>

              <Link
                href={`/araclarim?serviceId=${encodeURIComponent(sc.id)}&serviceName=${encodeURIComponent(sc.name)}`}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-bold text-navy transition hover:border-electric"
              >
                <Wrench className="h-4 w-4 text-electric" />
                Aracıma Bağla
              </Link>
            </div>
          );
        })()}

        {messageOpenId === sc.id && (
          <div className="space-y-3 rounded-2xl border border-electric/30 bg-cloud p-4">
            <p className="text-xs font-extrabold text-navy">
              {sc.name} — Doğrudan Mesaj
            </p>
            <input
              type="text"
              value={msgSubject}
              onChange={(e) => setMsgSubject(e.target.value)}
              placeholder="Konu (Örn. 60.000 km bakım fiyat bilgisi)"
              className="min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-xs font-semibold text-navy focus:border-electric focus:outline-none"
            />
            <textarea
              rows={2}
              value={msgBody}
              onChange={(e) => setMsgBody(e.target.value)}
              placeholder="Mesajınızı yazın..."
              className="w-full rounded-xl border border-slate-300 bg-white p-3 text-xs font-medium text-navy focus:border-electric focus:outline-none"
            />
            <button
              type="button"
              disabled={
                msgBusy ||
                msgSubject.trim().length < 3 ||
                msgBody.trim().length < 5
              }
              onClick={() => submitMessage(sc.id)}
              className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-digital-green px-5 text-xs font-extrabold text-white disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
              {msgBusy ? "Gönderiliyor..." : "Mesajı Gönder"}
            </button>
          </div>
        )}

        {reviewOpenId === sc.id && (
          <div className="space-y-3 rounded-2xl border border-slate-200 bg-cloud p-4">
            <div className="flex items-center gap-2">
              <label className="text-xs font-bold text-navy">Puan:</label>
              <select
                value={reviewRating}
                onChange={(e) => setReviewRating(Number(e.target.value))}
                className="min-h-10 rounded-lg border border-slate-300 bg-white px-3 text-xs font-bold"
              >
                {[5, 4, 3, 2, 1].map((n) => (
                  <option key={n} value={n}>
                    {n} Yıldız
                  </option>
                ))}
              </select>
            </div>
            <textarea
              rows={2}
              value={reviewComment}
              onChange={(e) => setReviewComment(e.target.value)}
              placeholder="Servis deneyiminizi kısaca paylaşın..."
              className="w-full rounded-xl border border-slate-300 bg-white p-3 text-xs font-medium text-navy focus:border-electric focus:outline-none"
            />
            <button
              type="button"
              disabled={reviewBusy || reviewComment.trim().length < 5}
              onClick={() => submitReview(sc.id)}
              className="min-h-12 rounded-xl bg-electric px-5 text-xs font-bold text-white disabled:opacity-50"
            >
              {reviewBusy ? "Gönderiliyor..." : "Yorumu Yayınla"}
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Search & Geolocation Bar */}
      <form
        onSubmit={handleSearch}
        className="space-y-3 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"
      >
        <div className="grid gap-3 sm:grid-cols-4">
          <div className="relative sm:col-span-2">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-muted" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Servis adı veya anahtar kelime ara (Örn. Şentürk)"
              className="min-h-12 w-full rounded-xl border border-slate-300 bg-white pl-10 pr-4 text-sm font-medium text-navy focus:border-electric focus:outline-none"
            />
          </div>
          <select
            aria-label="İl Filtresi"
            value={city}
            onChange={(e) => {
              const nextCity = e.target.value;
              setCity(nextCity);
              setDistrict("");
            }}
            className="min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold text-navy focus:border-electric focus:outline-none"
          >
            <option value="">Tüm İller (81)</option>
            {TR_CITIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <select
            aria-label="İlçe Filtresi"
            disabled={!city}
            value={district}
            onChange={(e) => setDistrict(e.target.value)}
            className="min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold text-navy focus:border-electric focus:outline-none disabled:bg-slate-100 disabled:text-slate-400"
          >
            <option value="">
              {city ? "Tüm İlçeler" : "Önce İl Seçin"}
            </option>
            {availableDistricts.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="submit"
            disabled={loading}
            className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-electric px-5 text-xs font-bold text-white transition hover:bg-electric-dark"
          >
            <Search className="h-4 w-4" />
            {loading ? "Aranıyor..." : "Filtrele"}
          </button>

          <button
            type="button"
            onClick={handleUseGeolocation}
            disabled={loading}
            className="inline-flex min-h-12 items-center gap-2 rounded-xl border border-slate-200 bg-cloud px-4 text-xs font-bold text-navy transition hover:border-electric"
          >
            <LocateFixed className="h-4 w-4 text-electric" />
            Konumumu Kullan
          </button>

          {geoNotice && (
            <span className="text-xs font-semibold text-slate-muted">
              {geoNotice}
            </span>
          )}
          {reviewFeedback && (
            <span className="text-xs font-bold text-digital-green">
              {reviewFeedback}
            </span>
          )}
          {msgFeedback && (
            <span className="text-xs font-bold text-digital-green">
              {msgFeedback}
            </span>
          )}
        </div>
      </form>

      {/* Tier 1: PRO Member Services (Top Priority) */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-extrabold text-navy">
            PRO Yetkili SERVIQ Üyeleri ({data.proServices.length})
          </h2>
          <span className="inline-flex items-center gap-1 text-xs font-bold text-electric">
            <ShieldCheck className="h-4 w-4" />
            Sigorta &amp; Yorum Doğrulamalı
          </span>
        </div>

        {data.proServices.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-5 text-xs font-medium text-slate-muted">
            Bu filtreye uygun PRO üye servis bulunamadı.
          </div>
        ) : (
          <div className="space-y-4">{data.proServices.map(renderProCard)}</div>
        )}
      </section>

      {/* Tier 2: BASIC Member Services (Unbadged) */}
      <section className="space-y-3">
        <h2 className="text-base font-extrabold text-navy">
          Diğer Üye Servisler ({data.basicServices.length})
        </h2>

        {data.basicServices.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-5 text-xs font-medium text-slate-muted">
            Bu filtreye uygun Basic üye servis bulunamadı.
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {data.basicServices.map((sc) => (
              <div
                key={sc.id}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-extrabold text-navy">
                      {sc.name}
                    </h3>
                    <p className="mt-0.5 text-xs font-medium text-slate-muted">
                      {sc.district}, {sc.city}
                    </p>
                    {sc.address && (
                      <p className="mt-1 text-[11px] text-slate-muted">
                        {sc.address}
                      </p>
                    )}
                  </div>
                  <Wrench className="h-4 w-4 shrink-0 text-slate-muted" />
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Tier 3: Quota-Optimized Interactive Map & Nearby Search */}
      <NearbyServiceMapPanel
        apiKey={mapsApiKey}
        memberPlaceIds={data.memberPlaceIds}
        enableInAppRoute={enableInAppRoute}
        externalRouteTarget={externalRouteTarget}
      />

      {/* External Regional Services (Quota-Controlled Google Places Adapter) */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-extrabold text-navy">
            Bölgedeki Diğer Servisler ({data.externalPlaces.length})
          </h2>
          <span className="rounded-full border border-slate-200 bg-white px-3 py-1 text-[11px] font-bold text-slate-muted">
            {data.externalSource === "google_places"
              ? "Google Places API (Kota Korumalı)"
              : "Yerel Harita Örneği (API Anahtarsız)"}
          </span>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {data.externalPlaces.map((place) => {
            const detail = placeDetails[place.placeId];
            const freeDirUrl = buildFreeGoogleMapsDirUrl({
              destLat: place.latitude,
              destLng: place.longitude,
              placeId: place.placeId,
              queryFallback: `${place.name} ${place.formattedAddress}`,
            });

            return (
              <div
                key={place.placeId}
                className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-sm font-extrabold text-navy">
                      {place.name}
                    </h3>
                    <MapPin className="h-4 w-4 shrink-0 text-slate-muted" />
                  </div>
                  <p className="mt-1 text-xs font-medium text-slate-muted">
                    {place.formattedAddress}
                  </p>
                </div>

                {detail ? (
                  <div className="space-y-1.5 rounded-xl border border-slate-100 bg-cloud p-3 text-xs">
                    <p className="font-bold text-navy">
                      Tel: {detail.phone ?? "Paylaşılmamış"}
                    </p>
                    <p className="font-semibold text-slate-muted">
                      Puan:{" "}
                      {detail.rating !== null
                        ? `${detail.rating} ★ (${detail.userRatingCount ?? 0} yorum)`
                        : "Yok"}
                      {detail.openNow !== null
                        ? detail.openNow
                          ? " • Şu an açık"
                          : " • Kapalı"
                        : ""}
                    </p>
                    {detail.googleMapsUri && (
                      <a
                        href={detail.googleMapsUri}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-bold text-electric"
                      >
                        Haritada Aç <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={loadingPlaceId === place.placeId}
                    onClick={() => loadEnterpriseDetails(place.placeId)}
                    className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-cloud px-4 text-xs font-bold text-navy transition hover:border-electric"
                  >
                    <Phone className="h-4 w-4 text-electric" />
                    {loadingPlaceId === place.placeId
                      ? "Yükleniyor..."
                      : "Telefon & Puanı Göster"}
                  </button>
                )}

                <div className="flex flex-wrap gap-2">
                  <a
                    href={freeDirUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-xl border border-digital-green/40 bg-digital-green/10 px-3 text-[11px] font-extrabold text-navy transition hover:bg-digital-green/20"
                  >
                    <Navigation className="h-3.5 w-3.5 text-digital-green" />
                    Yol Tarifi (Ücretsiz)
                    <ExternalLink className="h-3 w-3" />
                  </a>

                  <Link
                    href={`/araclarim?placeId=${encodeURIComponent(place.placeId)}`}
                    className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-[11px] font-bold text-navy transition hover:border-electric"
                  >
                    <Wrench className="h-3.5 w-3.5 text-electric" />
                    Aracıma Bağla
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
