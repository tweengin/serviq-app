import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getPlaceEnterpriseDetails } from "@/lib/google-places";

export async function GET(
  _request: Request,
  context: { params: Promise<{ placeId: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Oturum gerekli." }, { status: 401 });
  }

  const { placeId } = await context.params;
  if (!placeId || placeId.length > 160) {
    return NextResponse.json({ error: "Geçersiz placeId." }, { status: 400 });
  }

  const details = await getPlaceEnterpriseDetails(placeId);
  return NextResponse.json({ details });
}
