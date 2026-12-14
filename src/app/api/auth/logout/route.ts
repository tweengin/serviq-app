import { NextResponse } from "next/server";
import { revokeAuthSession } from "@/lib/auth";

export async function POST() {
  try {
    await revokeAuthSession();
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("logout error:", error);
    return NextResponse.json({ error: "Çıkış yapılamadı." }, { status: 500 });
  }
}
