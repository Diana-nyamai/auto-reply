import type { NextRequest } from "next/server";
import { logError } from "@/lib/api";
import { ingestInstagramComment } from "@/lib/instagram/ingest-comment";
import { safeEqual } from "@/lib/instagram/oauth-state";
import { instagramComments, verifyInstagramSignature } from "@/lib/instagram/webhook";

const MAX_BODY_BYTES = 512 * 1024;
const responseHeaders = { "Cache-Control": "no-store" };

export function GET(request: NextRequest) {
  const expected = process.env.META_WEBHOOK_VERIFY_TOKEN;
  const query = request.nextUrl.searchParams;
  const supplied = query.get("hub.verify_token");
  const challenge = query.get("hub.challenge");
  if (!expected || expected.length < 24 || query.get("hub.mode") !== "subscribe" ||
      !supplied || !safeEqual(expected, supplied) || !challenge || challenge.length > 256) {
    return new Response(null, { status: 403, headers: responseHeaders });
  }
  return new Response(challenge, { headers: { ...responseHeaders, "Content-Type": "text/plain; charset=utf-8" } });
}

export async function POST(request: NextRequest) {
  const secret = process.env.META_APP_SECRET;
  if (!secret || secret.length < 16) return new Response(null, { status: 503 });
  const signature = request.headers.get("x-hub-signature-256");
  if (!/^sha256=[a-f\d]{64}$/i.test(signature ?? "")) return new Response(null, { status: 401 });
  if (!request.body) return new Response(null, { status: 400 });

  try {
    const reader = request.body.getReader();
    const chunks: Uint8Array[] = [];
    let bytes = 0;
    try {
      while (true) {
        const part = await reader.read();
        if (part.done) break;
        bytes += part.value.byteLength;
        if (bytes > MAX_BODY_BYTES) {
          await reader.cancel();
          return new Response(null, { status: 413 });
        }
        chunks.push(part.value);
      }
    } finally {
      reader.releaseLock();
    }
    const body = Buffer.concat(chunks, bytes);
    if (!verifyInstagramSignature(body, signature, secret)) return new Response(null, { status: 401 });

    let payload: unknown;
    try { payload = JSON.parse(body.toString("utf8")); }
    catch { return new Response(null, { status: 400 }); }
    const comments = instagramComments(payload);
    if (comments === null) return new Response(null, { status: 400 });
    for (const comment of comments) await ingestInstagramComment(comment);
    return new Response(null, { status: 200, headers: responseHeaders });
  } catch (error) {
    logError("instagram.webhook_failed", error);
    return new Response(null, { status: 500 });
  }
}
