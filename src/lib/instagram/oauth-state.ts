import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

export const stateCookie = "autoreply-instagram-state";
export const stateLifetimeSeconds = 600;

export function safeEqual(first: string, second: string) {
  const a = Buffer.from(first);
  const b = Buffer.from(second);
  return a.length === b.length && timingSafeEqual(a, b);
}

function stateMac(secret: string, scope: string, nonce: string, expiry: number) {
  return createHmac("sha256", secret).update(JSON.stringify(["instagram-oauth", scope, nonce, expiry])).digest("base64url");
}

export function issueInstagramState(secret: string, scope: string, now = Date.now()) {
  const nonce = randomBytes(32).toString("base64url");
  const expiry = now + stateLifetimeSeconds * 1000;
  return `${nonce}.${expiry}.${stateMac(secret, scope, nonce, expiry)}`;
}

export function verifyInstagramState(
  state: string | null, cookie: string | undefined, secret: string, scope: string, now = Date.now(),
) {
  if (!state || !cookie || !safeEqual(state, cookie)) return false;
  const match = /^(?<nonce>[\w-]{43})\.(?<time>\d{13})\.(?<mac>[\w-]{43})$/.exec(state)?.groups;
  if (!match) return false;
  const expiry = Number(match.time);
  return expiry > now && expiry <= now + stateLifetimeSeconds * 1000 &&
    safeEqual(match.mac, stateMac(secret, scope, match.nonce, expiry));
}
