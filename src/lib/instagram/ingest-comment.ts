import { getDb } from "@/lib/db/client";
import { recordIncomingEvent } from "@/lib/automation/incoming";
import type { InstagramComment } from "./webhook";

export async function ingestInstagramComment(comment: InstagramComment) {
  return getDb().$transaction(async (tx) => {
    const account = await tx.instagramAccount.findUnique({
      where: { provider_externalId: { provider: "LIVE", externalId: comment.accountId } },
      select: { id: true, workspaceId: true, status: true, username: true },
    });
    if (account?.status !== "CONNECTED" || account.username.toLowerCase() === comment.username?.toLowerCase()) return;

    const { workspaceId } = account;
    const receipt = await recordIncomingEvent(tx, {
      workspaceId, instagramAccountId: account.id,
      eventId: comment.commentId, contactExternalId: comment.authorId, username: comment.username,
      event: { kind: "COMMENT", text: comment.text, mediaId: comment.mediaId, occurredAt: comment.occurredAt },
    });
    if (receipt.duplicate) return;
    const { recorded, contactId, match } = receipt;

    if (match) {
      await tx.automationExecution.create({
        data: {
          workspaceId, webhookEventId: recorded.id, automationId: match.id, automationName: match.name,
          matchedKeyword: match.keyword, action: match.rule.action, status: "MATCHED",
          reason: "Live replies are disabled.",
        },
      });
    }
    await tx.webhookEvent.update({
      where: { id: recorded.id, workspaceId },
      data: { contactId, status: match ? "PROCESSED" : "UNMATCHED" },
    });
  });
}
