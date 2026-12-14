import { NextResponse } from "next/server";
import { UserRole } from "@prisma/client";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  getAnonymizedServiceReport,
  type AnalyticsRange,
} from "@/lib/service-analytics";

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Oturum gerekli." }, { status: 401 });
  }
  if (
    user.role !== UserRole.SERVICE_ADMIN &&
    user.role !== UserRole.PLATFORM_ADMIN
  ) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 403 });
  }

  const serviceCenter =
    user.serviceCenters[0] ??
    (user.role === UserRole.PLATFORM_ADMIN
      ? await prisma.serviceCenter.findFirst({ orderBy: { createdAt: "asc" } })
      : null);

  if (!serviceCenter) {
    return NextResponse.json(
      { error: "Servis işletmesi bulunamadı." },
      { status: 404 }
    );
  }

  const { searchParams } = new URL(request.url);
  const rawRange = searchParams.get("range");
  const range: AnalyticsRange =
    rawRange === "daily" || rawRange === "weekly" ? rawRange : "monthly";

  const report = await getAnonymizedServiceReport(serviceCenter, range);
  return NextResponse.json(report);
}
