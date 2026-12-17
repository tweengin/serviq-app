import "server-only";
import { prisma } from "@/lib/prisma";
import { isServiceProActive } from "@/lib/work-order-access";
import {
  searchNearbyNonMemberPlaces,
  type ExternalPlaceSummary,
} from "@/lib/google-places";

export interface DirectoryReviewItem {
  id: string;
  authorLabel: string;
  rating: number;
  comment: string;
  serviceReply: string | null;
  repliedAt: string | null;
  createdAt: string;
}

export interface DirectoryCampaignItem {
  id: string;
  title: string;
  discountBadge: string;
  description: string | null;
  validUntil: string | null;
}

export interface DirectoryServiceCard {
  id: string;
  name: string;
  city: string;
  district: string;
  address: string | null;
  phone: string | null;
  latitude: number | null;
  longitude: number | null;
  googlePlaceId: string | null;
  isVerified: boolean;
  isPro: boolean;
  avgRating: number | null;
  reviewCount: number;
  insurancePartners: Array<{ code: string; name: string }>;
  campaigns: DirectoryCampaignItem[];
  reviews: DirectoryReviewItem[];
}

export interface DirectoryPayload {
  proServices: DirectoryServiceCard[];
  basicServices: DirectoryServiceCard[];
  externalPlaces: ExternalPlaceSummary[];
  externalSource: "google_places" | "local_fallback";
  memberPlaceIds: string[];
}

function maskReviewerName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/);
  if (parts.length <= 1) return parts[0] || "Kullanıcı";
  return `${parts[0]} ${parts[parts.length - 1][0]}.`;
}

export async function getDirectoryListing(params: {
  city?: string;
  district?: string;
  q?: string;
  lat?: number | null;
  lng?: number | null;
}): Promise<DirectoryPayload> {
  const allCenters = await prisma.serviceCenter.findMany({
    include: {
      insurancePartners: {
        include: {
          insuranceCompany: { select: { code: true, name: true, isActive: true } },
        },
      },
      campaigns: {
        where: { isActive: true },
        orderBy: { createdAt: "desc" },
        take: 3,
      },
      reviews: {
        orderBy: { createdAt: "desc" },
        take: 5,
        include: {
          author: { select: { fullName: true } },
        },
      },
    },
    orderBy: { createdAt: "asc" },
  });

  const cityFilter = params.city?.trim().toLocaleLowerCase("tr-TR") ?? "";
  const districtFilter = params.district?.trim().toLocaleLowerCase("tr-TR") ?? "";
  const qFilter = params.q?.trim().toLocaleLowerCase("tr-TR") ?? "";

  const excludePlaceIds = allCenters
    .map((sc) => sc.googlePlaceId)
    .filter((id): id is string => Boolean(id));

  const filtered = allCenters.filter((sc) => {
    if (cityFilter && !sc.city.toLocaleLowerCase("tr-TR").includes(cityFilter)) {
      return false;
    }
    if (
      districtFilter &&
      !sc.district.toLocaleLowerCase("tr-TR").includes(districtFilter)
    ) {
      return false;
    }
    if (qFilter) {
      const hay = `${sc.name} ${sc.city} ${sc.district}`.toLocaleLowerCase("tr-TR");
      if (!hay.includes(qFilter)) return false;
    }
    return true;
  });

  const proServices: DirectoryServiceCard[] = [];
  const basicServices: DirectoryServiceCard[] = [];

  for (const sc of filtered) {
    const isPro = isServiceProActive(sc);
    const reviewCount = sc.reviews.length;
    const avgRating =
      reviewCount > 0
        ? Number(
            (
              sc.reviews.reduce((sum, r) => sum + r.rating, 0) / reviewCount
            ).toFixed(1)
          )
        : null;

    const card: DirectoryServiceCard = {
      id: sc.id,
      name: sc.name,
      city: sc.city,
      district: sc.district,
      address: sc.address,
      phone: sc.phone,
      latitude: sc.latitude,
      longitude: sc.longitude,
      googlePlaceId: sc.googlePlaceId,
      isVerified: sc.isVerified,
      isPro,
      avgRating: isPro ? avgRating : null,
      reviewCount: isPro ? reviewCount : 0,
      insurancePartners: isPro
        ? sc.insurancePartners
            .filter((ip) => ip.insuranceCompany.isActive)
            .map((ip) => ({
              code: ip.insuranceCompany.code,
              name: ip.insuranceCompany.name,
            }))
        : [],
      campaigns: isPro
        ? sc.campaigns.map((c) => ({
            id: c.id,
            title: c.title,
            discountBadge: c.discountBadge,
            description: c.description,
            validUntil: c.validUntil?.toISOString() ?? null,
          }))
        : [],
      reviews: isPro
        ? sc.reviews.map((r) => ({
            id: r.id,
            authorLabel: maskReviewerName(r.author.fullName),
            rating: r.rating,
            comment: r.comment,
            serviceReply: r.serviceReply,
            repliedAt: r.repliedAt?.toISOString() ?? null,
            createdAt: r.createdAt.toISOString(),
          }))
        : [],
    };

    if (isPro) {
      proServices.push(card);
    } else {
      basicServices.push(card);
    }
  }

  const external = await searchNearbyNonMemberPlaces({
    lat: params.lat,
    lng: params.lng,
    city: params.city,
    district: params.district,
    excludePlaceIds,
  });

  return {
    proServices,
    basicServices,
    externalPlaces: external.places,
    externalSource: external.source,
    memberPlaceIds: excludePlaceIds,
  };
}
