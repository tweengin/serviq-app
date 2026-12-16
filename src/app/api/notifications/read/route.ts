import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const readSchema = z.object({
  kind: z.enum(["message", "review", "all"]),
  id: z.string().min(5).optional(),
});

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Oturum gerekli." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Geçersiz istek." }, { status: 400 });
  }

  const parsed = readSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Geçersiz parametre." }, { status: 400 });
  }

  const now = new Date();
  const { kind, id } = parsed.data;

  if (kind === "message" && id) {
    await prisma.serviceMessage.updateMany({
      where: {
        id,
        senderUserId: user.id,
        serviceReply: { not: null },
      },
      data: { ownerReadAt: now },
    });
  } else if (kind === "review" && id) {
    await prisma.serviceReview.updateMany({
      where: {
        id,
        authorUserId: user.id,
        serviceReply: { not: null },
      },
      data: { ownerReadAt: now },
    });
  } else if (kind === "all") {
    await Promise.all([
      prisma.serviceMessage.updateMany({
        where: {
          senderUserId: user.id,
          serviceReply: { not: null },
          ownerReadAt: null,
        },
        data: { ownerReadAt: now },
      }),
      prisma.serviceReview.updateMany({
        where: {
          authorUserId: user.id,
          serviceReply: { not: null },
          ownerReadAt: null,
        },
        data: { ownerReadAt: now },
      }),
    ]);
  } else {
    return NextResponse.json({ error: "Bildirim ID gerekli." }, { status: 400 });
  }

  return NextResponse.json({ ok: true });
}
