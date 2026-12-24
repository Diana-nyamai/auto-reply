import { NextResponse, type NextRequest } from "next/server";
import { logError } from "@/lib/api";
import { getWorkspaceContext } from "@/lib/auth/context";
import { getDb } from "@/lib/db/client";
import {
  connectInstagramProfile, InstagramApiError, sealInstagramToken, subscribeInstagramComments,
} from "@/lib/instagram/meta-client";
import { instagramOAuthConfig } from "@/lib/instagram/meta-config";
import { stateCookie, verifyInstagramState } from "@/lib/instagram/oauth-state";

export async function GET(request: NextRequest) {
  const config = instagramOAuthConfig();
  if (!config) return new Response("Instagram Login is awaiting configuration.", { status: 503 });

  const appUrl = config.NEXTAUTH_URL;
  function finish(result: string) {
    const location = new URL("/settings", appUrl);
    location.searchParams.set("instagram", result);
    const response = NextResponse.redirect(location, 303);
    response.cookies.set(stateCookie, "", { maxAge: 0, path: "/api/instagram/connect/callback" });
    response.headers.set("Cache-Control", "no-store");
    response.headers.set("Referrer-Policy", "no-referrer");
    return response;
  }

  try {
    const context = await getWorkspaceContext();
    const query = request.nextUrl.searchParams;
    if (!context?.canWrite || context.demo || !verifyInstagramState(
      query.get("state"), request.cookies.get(stateCookie)?.value, config.NEXTAUTH_SECRET,
      `${context.workspace.id}:${context.user.id}`,
    )) return finish("expired");

    if (query.has("error")) return finish("cancelled");
    const code = query.get("code");
    if (!code || code.length > 4096) return finish("failed");

    const identity = await connectInstagramProfile(config, code);
    const db = getDb();
    const workspaceId = context.workspace.id;
    const key = { provider: "LIVE" as const, externalId: identity.externalId };
    const where = { provider_externalId: key, workspaceId };
    const claimed = await db.instagramAccount.findUnique({
      where: { provider_externalId: key }, select: { workspaceId: true },
    });
    if (claimed && claimed.workspaceId !== workspaceId) return finish("taken");
    // Reserve account ownership before enabling delivery, without changing an existing connection.
    await db.instagramAccount.upsert({
      where, create: { ...key, workspaceId, username: identity.username }, update: {},
    });
    await subscribeInstagramComments(config, identity.externalId, identity.token);
    await db.instagramAccount.update({
      where,
      data: {
        status: "CONNECTED", username: identity.username, tokenExpiresAt: identity.expiresAt,
        encryptedAccessToken: sealInstagramToken(identity.token, identity.businessId, config.INSTAGRAM_TOKEN_KEY, workspaceId, identity.externalId),
      },
    });
    return finish("connected");
  } catch (error) {
    if (error instanceof InstagramApiError) {
      console.error(JSON.stringify({
        level: "error", event: "instagram.connect_failed", stage: error.stage,
        status: error.status, metaCode: error.metaCode, metaSubcode: error.metaSubcode,
      }));
      if (error.stage === "select_account") return finish("select_account");
      return finish(error.stage === "subscribe_comments" ? "subscription" : "failed");
    }
    logError("instagram.connect_failed", error);
    return finish("failed");
  }
}
