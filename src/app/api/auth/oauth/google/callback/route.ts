import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { OAuthProvider } from "@prisma/client";
import { createAuthSession, getHomePathForRole } from "@/lib/auth";
import {
  findOrCreateOAuthUser,
  getAppOrigin,
  isGoogleOAuthConfigured,
} from "@/lib/oauth";

export async function GET(request: Request) {
  const origin = getAppOrigin(request.url);
  if (!isGoogleOAuthConfigured()) {
    return NextResponse.redirect(
      `${origin}/giris?oauth_notice=google_not_configured`
    );
  }

  const { searchParams } = new URL(request.url);
  const code = searchParams.get("code");
  const state = searchParams.get("state");

  const cookieStore = await cookies();
  const expectedState = cookieStore.get("serviq_oauth_state")?.value;
  cookieStore.delete("serviq_oauth_state");

  if (!code || !state || !expectedState || state !== expectedState) {
    return NextResponse.redirect(`${origin}/giris?oauth_notice=oauth_failed`);
  }

  try {
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: process.env.GOOGLE_CLIENT_ID!.trim(),
        client_secret: process.env.GOOGLE_CLIENT_SECRET!.trim(),
        redirect_uri: `${origin}/api/auth/oauth/google/callback`,
        grant_type: "authorization_code",
      }),
    });

    if (!tokenRes.ok) {
      return NextResponse.redirect(`${origin}/giris?oauth_notice=oauth_failed`);
    }

    const tokenJson = (await tokenRes.json()) as { access_token?: string };
    if (!tokenJson.access_token) {
      return NextResponse.redirect(`${origin}/giris?oauth_notice=oauth_failed`);
    }

    const profileRes = await fetch(
      "https://openidconnect.googleapis.com/v1/userinfo",
      {
        headers: { Authorization: `Bearer ${tokenJson.access_token}` },
      }
    );

    if (!profileRes.ok) {
      return NextResponse.redirect(`${origin}/giris?oauth_notice=oauth_failed`);
    }

    const profile = (await profileRes.json()) as {
      sub?: string;
      email?: string;
      name?: string;
    };

    if (!profile.sub) {
      return NextResponse.redirect(`${origin}/giris?oauth_notice=oauth_failed`);
    }

    const user = await findOrCreateOAuthUser({
      provider: OAuthProvider.GOOGLE,
      providerAccountId: profile.sub,
      email: profile.email ?? null,
      fullName: profile.name ?? null,
    });

    await createAuthSession(user.id, request.headers.get("user-agent"));
    return NextResponse.redirect(`${origin}${getHomePathForRole(user.role)}`);
  } catch (error) {
    console.error("google oauth callback error:", error);
    return NextResponse.redirect(`${origin}/giris?oauth_notice=oauth_failed`);
  }
}
