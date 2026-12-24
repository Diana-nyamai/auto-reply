import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";

const igId = z.string().regex(/^\d{1,30}$/);
const commentValue = z.object({
  comment_id: igId.optional(), id: igId.optional(), text: z.string().max(10_000).optional(), media: z.object({ id: igId }),
  from: z.object({ id: igId, username: z.string().regex(/^[a-zA-Z0-9._]{1,30}$/).optional() }).optional(),
  self_ig_scoped_id: igId.optional(),
});

const envelope = z.object({
  object: z.literal("instagram"),
  entry: z.array(z.object({
    id: igId,
    time: z.number().int().nonnegative().max(4_102_444_800_000).optional(),
    changes: z.array(z.object({ field: z.string(), value: z.unknown() })).optional(),
  })),
});

export function verifyInstagramSignature(body: Uint8Array, signature: string | null, secret: string) {
  const match = /^sha256=([a-f\d]{64})$/i.exec(signature ?? "");
  if (!match) return false;
  const expected = createHmac("sha256", secret).update(body).digest();
  return timingSafeEqual(expected, Buffer.from(match[1], "hex"));
}

export function instagramComments(payload: unknown, receivedAt = new Date()) {
  const parsed = envelope.safeParse(payload);
  if (!parsed.success) return null;
  return parsed.data.entry.flatMap((entry) => (entry.changes ?? []).flatMap((change) => {
    if (change.field !== "comments") return [];
    const comment = commentValue.safeParse(change.value);
    if (!comment.success) return [];
    const { comment_id, id, media, from, self_ig_scoped_id, text } = comment.data;
    const commentId = comment_id ?? id;
    if (!commentId) return [];
    if (from && (from.id === entry.id || from.id === self_ig_scoped_id)) return [];

    return [{
      accountId: entry.id, commentId, mediaId: media.id, text: text ?? "",
      authorId: from?.id ?? null, username: from?.username ?? null,
      occurredAt: entry.time ? new Date(entry.time > 4_102_444_800 ? entry.time : entry.time * 1000) : receivedAt,
    }];
  }));
}

export type InstagramComment = NonNullable<ReturnType<typeof instagramComments>>[number];
