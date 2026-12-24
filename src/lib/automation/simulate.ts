import { logError, RequestError } from "@/lib/api";
import { getDb } from "@/lib/db/client";
import { mockInstagramProvider, MockDeliveryError } from "@/lib/instagram/provider";
import { matchAutomation, replyBlockReason } from "./engine";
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

    const idempotencyKey = `${event.kind}:${input.eventId}`;
    const where = { instagramAccountId_idempotencyKey: { instagramAccountId: account.id, idempotencyKey } };
    const previous = await tx.webhookEvent.findUnique({ where, include: { execution: true } });
    if (previous) return { duplicate: true, event: previous };
    if (account.status !== "CONNECTED") {
      throw new RequestError(409, "Connect the mock Instagram account in Settings first.");
    }

    const receipt = await tx.webhookEvent.createMany({
      data: { ...event, workspaceId, instagramAccountId: account.id, idempotencyKey },
      skipDuplicates: true,
    });
    const recorded = await tx.webhookEvent.findUniqueOrThrow({ where, include: { execution: true } });
    if (!receipt.count) return { duplicate: true, event: recorded };

    const contactKey = { instagramAccountId: account.id, externalId: username };
    await tx.contact.createMany({
      data: { ...contactKey, workspaceId, username, lastInteractionAt: event.occurredAt },
      skipDuplicates: true,
    });
    await tx.contact.updateMany({
      where: { ...contactKey, lastInteractionAt: { lt: event.occurredAt } },
      data: { lastInteractionAt: event.occurredAt },
    });
    const contact = await tx.contact.findUniqueOrThrow({
      where: { instagramAccountId_externalId: contactKey },
      select: { id: true },
    });

    const automations = await tx.automation.findMany({
      where: { workspaceId, enabled: true },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      include: { rule: true },
    });
    const match = matchAutomation(automations, event);
    if (match) {
      const { action, template } = match.rule;
      let reason = replyBlockReason(event, action, now);
      let status: "BLOCKED" | "SUCCEEDED" | "FAILED" = reason ? "BLOCKED" : "SUCCEEDED";
      let providerActionId: string | undefined;
      if (!reason) {
        const reply = template.replaceAll("{{username}}", username);
        try {
          ({ providerActionId } = await mockInstagramProvider.sendReply({
            targetId: recorded.id, action, text: reply, forceFailure: input.forceFailure,
          }));
        } catch (error) {
          if (!(error instanceof MockDeliveryError)) throw error;
          logError("instagram.mock_delivery_failed", error);
          status = "FAILED";
          reason = error.message;
        }
      }
      await tx.automationExecution.create({
        data: {
          workspaceId, automationId: match.id, webhookEventId: recorded.id, automationName: match.name,
          matchedKeyword: match.keyword, action, status, reason, providerActionId,
          reply: status === "SUCCEEDED" ? template.replaceAll("{{username}}", username) : null,
        },
      });
    }

    const updated = await tx.webhookEvent.update({
      where: { id: recorded.id, workspaceId },
      data: { contactId: contact.id, status: match ? "PROCESSED" : "UNMATCHED" },
      include: { execution: true },
    });
    return { duplicate: false, event: updated };
  });
}
