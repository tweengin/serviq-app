import { NextResponse } from "next/server";
import { getDirectoryListing } from "@/lib/directory";

export async function GET(request: Request) {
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
