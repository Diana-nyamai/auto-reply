import { NextResponse, type NextRequest } from "next/server";
import { RequestError, workspaceApi } from "@/lib/api";
import { instagramAuthorizeUrl } from "@/lib/instagram/meta-client";
import { instagramOAuthConfig } from "@/lib/instagram/meta-config";
import { issueInstagramState, stateCookie, stateLifetimeSeconds } from "@/lib/instagram/oauth-state";

export function POST(request: NextRequest) {
  return workspaceApi(request, async ({ workspace, user, demo }) => {
    if (demo) throw new RequestError(403, "Use your signed-in workspace to connect Instagram.");
    const config = instagramOAuthConfig();
    if (!config) throw new RequestError(503, "Instagram Login is awaiting configuration.");
    if (request.headers.get("origin") !== new URL(config.NEXTAUTH_URL).origin) {
      throw new RequestError(403, "Open AutoReply at its configured sign-in address.");
    }
    const state = issueInstagramState(config.NEXTAUTH_SECRET, `${workspace.id}:${user.id}`);
    const response = NextResponse.redirect(instagramAuthorizeUrl(config, state), 303);
    response.cookies.set(stateCookie, state, {
      httpOnly: true, sameSite: "lax", secure: config.NEXTAUTH_URL.startsWith("https:"),
      maxAge: stateLifetimeSeconds, path: "/api/instagram/connect/callback",
    });
    response.headers.set("Cache-Control", "no-store");
    return response;
  });
}
