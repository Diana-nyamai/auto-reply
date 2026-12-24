import { logError, RequestError } from "@/lib/api";
import { getDb } from "@/lib/db/client";
import { mockInstagramProvider } from "@/lib/instagram/provider";
import { deliverReplies } from "./delivery";
import { replyBlockReason } from "./engine";
import { eventKey, recordIncomingEvent } from "./incoming";
import type { SimulatorInput } from "./validation";

export async function simulateEvent(workspaceId: string, input: SimulatorInput) {
  const now = new Date();
  const event = {
    kind: input.kind,
    text: input.text,
    mediaId: input.kind === "COMMENT" ? input.mediaId || null : null,
    occurredAt: new Date(now.getTime() - input.ageHours * 3_600_000),
  };
  const username = input.username.toLowerCase();

  return getDb().$transaction(async (tx) => {
    const account = await tx.instagramAccount.findUnique({
      where: { provider_externalId: { provider: "MOCK", externalId: workspaceId } },
      select: { id: true, status: true },
    });
    if (!account) throw new RequestError(409, "Connect the mock Instagram account in Settings first.");

    const idempotencyKey = eventKey(event, input.eventId);
    const where = { instagramAccountId_idempotencyKey: { instagramAccountId: account.id, idempotencyKey } };
    const previous = await tx.webhookEvent.findUnique({ where, include: { execution: true } });
    if (previous) return { duplicate: true, event: previous };
    if (account.status !== "CONNECTED") {
      throw new RequestError(409, "Connect the mock Instagram account in Settings first.");
    }

    const receipt = await recordIncomingEvent(tx, {
      workspaceId, instagramAccountId: account.id, eventId: input.eventId,
      contactExternalId: username, username, event,
    });
    if (receipt.duplicate) return { duplicate: true, event: receipt.recorded };
    const { recorded, contactId, match } = receipt;
    if (match) {
      const { action } = match.rule;
      const blocked = replyBlockReason(event, action, now);
      const delivery = blocked ? undefined : await deliverReplies(mockInstagramProvider, match.rule, {
        targetId: recorded.id, username, forceFailure: input.forceFailure,
      });
      if (delivery?.failure) logError("instagram.mock_delivery_failed", delivery.failure);
      await tx.automationExecution.create({
        data: {
          workspaceId, automationId: match.id, webhookEventId: recorded.id, automationName: match.name,
          matchedKeyword: match.keyword, action,
          status: blocked ? "BLOCKED" : delivery?.failure ? "FAILED" : "SUCCEEDED",
          reason: blocked ?? delivery?.reason,
          reply: delivery?.reply, providerActionId: delivery?.providerActionId,
          publicReply: delivery?.publicReply, publicProviderActionId: delivery?.publicProviderActionId,
        },
      });
    }

    const updated = await tx.webhookEvent.update({
      where: { id: recorded.id, workspaceId },
      data: { contactId, status: match ? "PROCESSED" : "UNMATCHED" },
      include: { execution: true },
    });
    return { duplicate: false, event: updated };
  });
}
