import { createCipheriv, randomBytes } from "node:crypto";
import { z } from "zod";
import type { InstagramOAuthConfig } from "./meta-config";

const tokenResponse = z.object({ access_token: z.string().min(1), expires_in: z.number().int().nonnegative().optional() });
const business = z.object({ client_business_id: z.string().regex(/^\d+$/) });
const accounts = z.object({
  data: z.array(z.object({
    id: z.string().regex(/^\d+$/),
    username: z.string().regex(/^[a-zA-Z0-9._]{1,30}$/),
  })),
  paging: z.object({ next: z.string().optional() }).optional(),
});
const subscription = z.object({ success: z.literal(true) });

export class InstagramApiError extends Error {
  constructor(readonly stage: string, readonly status?: number, readonly metaCode?: number, readonly metaSubcode?: number) {
    super(`Instagram request failed at ${stage}.`);
    this.name = "InstagramApiError";
  }
}

const errorEnvelope = z.object({ error: z.object({ code: z.number().optional(), error_subcode: z.number().optional() }) });

async function readMeta<T>(url: URL, stage: string, schema: z.ZodType<T>, init?: RequestInit) {
  let response: Response;
  try {
    response = await fetch(url, { ...init, redirect: "error", cache: "no-store", signal: AbortSignal.timeout(10_000) });
  } catch {
    throw new InstagramApiError(stage);
  }
  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const error = errorEnvelope.safeParse(body);
    throw new InstagramApiError(stage, response.status, error.data?.error.code, error.data?.error.error_subcode);
  }
  const result = schema.safeParse(body);
  if (!result.success) throw new InstagramApiError(stage, response.status);
  return result.data;
}

export function instagramAuthorizeUrl(config: InstagramOAuthConfig, state: string) {
  const url = new URL("https://www.facebook.com/dialog/oauth");
  url.search = new URLSearchParams({
    client_id: config.META_APP_ID,
    config_id: config.META_CONFIG_ID,
    display: "popup",
    override_default_response_type: "true",
    redirect_uri: config.INSTAGRAM_REDIRECT_URI,
    response_type: "code",
    prompt: "login",
    state,
  }).toString();
  return url;
}

export async function connectInstagramProfile(config: InstagramOAuthConfig, code: string) {
  const graph = `https://graph.facebook.com/${config.META_GRAPH_VERSION}`;
  const exchange = new URL(`${graph}/oauth/access_token`);
  exchange.search = new URLSearchParams({
    client_id: config.META_APP_ID, client_secret: config.META_APP_SECRET,
    redirect_uri: config.INSTAGRAM_REDIRECT_URI, code,
  }).toString();
  const token = await readMeta(exchange, "code_exchange", tokenResponse);
  const headers = { Authorization: `Bearer ${token.access_token}` };
  const [owner, assigned] = await Promise.all([
    readMeta(new URL(`${graph}/me?fields=client_business_id`), "business", business, { headers }),
    readMeta(new URL(`${graph}/me/assigned_instagram_accounts?fields=id,username`), "accounts", accounts, { headers }),
  ]);
  if (assigned.data.length !== 1 || assigned.paging?.next) throw new InstagramApiError("select_account");

  const identity = assigned.data[0];
  return {
    externalId: identity.id, username: identity.username, token: token.access_token,
    businessId: owner.client_business_id,
    expiresAt: token.expires_in ? new Date(Date.now() + token.expires_in * 1000) : null,
  };
}

export async function subscribeInstagramComments(config: InstagramOAuthConfig, externalId: string, token: string) {
  const url = new URL(`https://graph.facebook.com/${config.META_GRAPH_VERSION}/${externalId}/subscribed_apps`);
  await readMeta(url, "subscribe_comments", subscription, {
    method: "POST", headers: { Authorization: `Bearer ${token}` },
    body: new URLSearchParams({ subscribed_fields: "comments" }),
  });
}

export function sealInstagramToken(token: string, businessId: string, key: string, workspaceId: string, externalId: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", Buffer.from(key, "hex"), iv);
  cipher.setAAD(Buffer.from(JSON.stringify(["instagram-live-token", workspaceId, externalId])));
  const bytes = Buffer.concat([cipher.update(JSON.stringify({ token, businessId }), "utf8"), cipher.final()]);
  return ["v1", iv.toString("base64url"), cipher.getAuthTag().toString("base64url"), bytes.toString("base64url")].join(".");
}
