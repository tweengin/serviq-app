import { NextResponse } from "next/server";
import { UserRole } from "@prisma/client";
import { z } from "zod";
import { writeAuditLog } from "@/lib/audit";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isServiceProActive } from "@/lib/work-order-access";

const MAX_ACTIVE_TECHNICIANS = 30;

const createTechnicianSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "Usta adı en az 2 karakter olmalıdır.")
    .max(60, "Usta adı çok uzun."),
  specialty: z.string().trim().max(60).optional().nullable(),
});

async function resolveServiceCenter(user: NonNullable<Awaited<ReturnType<typeof getCurrentUser>>>) {
  return (
    user.serviceCenters[0] ??
    (user.role === UserRole.PLATFORM_ADMIN
      ? await prisma.serviceCenter.findFirst({ orderBy: { createdAt: "asc" } })
      : null)
  );
}

export async function GET() {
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

  const serviceCenter = await resolveServiceCenter(user);
  if (!serviceCenter) {
    return NextResponse.json({ technicians: [] });
  }

  const technicians = await prisma.serviceTechnician.findMany({
    where: { serviceCenterId: serviceCenter.id, isActive: true },
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      fullName: true,
      specialty: true,
      createdAt: true,
    },
  });

  return NextResponse.json({
    technicians: technicians.map((t) => ({
      id: t.id,
      fullName: t.fullName,
      specialty: t.specialty,
      createdAt: t.createdAt.toISOString(),
    })),
  });
}

export async function POST(request: Request) {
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

  const serviceCenter = await resolveServiceCenter(user);
  if (!serviceCenter) {
    return NextResponse.json(
      { error: "Servis işletmesi bulunamadı." },
      { status: 404 }
    );
  }

  if (!isServiceProActive(serviceCenter)) {
    return NextResponse.json(
      {
        error:
          "Usta / teknisyen yönetimi yalnızca aktif PRO üye servislerde kullanılabilir.",
      },
      { status: 403 }
    );
  }

  try {
    const body = await request.json();
    const parsed = createTechnicianSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Geçersiz usta bilgisi." },
        { status: 400 }
      );
    }

    const activeCount = await prisma.serviceTechnician.count({
      where: { serviceCenterId: serviceCenter.id, isActive: true },
    });
    if (activeCount >= MAX_ACTIVE_TECHNICIANS) {
      return NextResponse.json(
        {
          error: `En fazla ${MAX_ACTIVE_TECHNICIANS} aktif usta eklenebilir.`,
        },
        { status: 400 }
      );
    }

    const technician = await prisma.serviceTechnician.create({
      data: {
        serviceCenterId: serviceCenter.id,
        fullName: parsed.data.fullName,
        specialty: parsed.data.specialty?.trim() || null,
        isActive: true,
      },
      select: {
        id: true,
        fullName: true,
        specialty: true,
        createdAt: true,
      },
    });

    await writeAuditLog({
      actorUserId: user.id,
      actorRole: user.role,
      action: "SERVICE_TECHNICIAN_CREATED",
      targetType: "ServiceTechnician",
      targetId: technician.id,
      metadata: { serviceCenterId: serviceCenter.id, fullName: technician.fullName },
    });

    return NextResponse.json(
      {
        ok: true,
        technician: {
          id: technician.id,
          fullName: technician.fullName,
          specialty: technician.specialty,
          createdAt: technician.createdAt.toISOString(),
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("create technician error:", error);
    return NextResponse.json({ error: "Usta eklenemedi." }, { status: 500 });
  }
}
