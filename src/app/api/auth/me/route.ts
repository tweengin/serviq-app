import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ user: null });
  }

  return NextResponse.json({
    user: {
      id: user.id,
      role: user.role,
      fullName: user.fullName,
      email: user.email,
      phone: user.phone,
      serviceCenters: user.serviceCenters.map((sc) => ({
        id: sc.id,
        name: sc.name,
        city: sc.city,
        district: sc.district,
        tier: sc.tier,
        proStatus: sc.proStatus,
        trialEndsAt: sc.trialEndsAt,
      })),
    },
  });
}
