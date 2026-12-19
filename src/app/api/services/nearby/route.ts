import { NextResponse } from "next/server";
import { getDirectoryListing } from "@/lib/directory";
import { checkRateLimit, createRateLimitResponse } from "@/lib/rate-limit";

export async function GET(request: Request) {
  const rl = checkRateLimit(request, {
    bucket: "services:nearby",
    limit: 30,
    windowMs: 60_000,
  });
  if (!rl.allowed) {
    return createRateLimitResponse(rl);
  }

  const { searchParams } = new URL(request.url);
  const city = searchParams.get("city") ?? undefined;
  const district = searchParams.get("district") ?? undefined;
  const q = searchParams.get("q") ?? undefined;
  const latRaw = searchParams.get("lat");
  const lngRaw = searchParams.get("lng");

  const lat = latRaw ? Number(latRaw) : null;
  const lng = lngRaw ? Number(lngRaw) : null;

  const listing = await getDirectoryListing({
    city,
    district,
    q,
    lat: Number.isFinite(lat) ? lat : null,
    lng: Number.isFinite(lng) ? lng : null,
  });

  return NextResponse.json(listing);
}
