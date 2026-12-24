import type { Prisma } from "@/generated/prisma/client";
import { matchAutomation, type IncomingEvent } from "./engine";

export function eventKey(event: IncomingEvent, eventId: string) {
  return `${event.kind}:${eventId}`;
}

export async function recordIncomingEvent(tx: Prisma.TransactionClient, args: {
  workspaceId: string;
  instagramAccountId: string;
  eventId: string;
  contactExternalId: string | null;
  username: string | null;
  event: IncomingEvent;
}) {
  const { workspaceId, instagramAccountId, eventId, event } = args;
  const idempotencyKey = eventKey(event, eventId);
  const where = { instagramAccountId_idempotencyKey: { instagramAccountId, idempotencyKey } };
  const inserted = await tx.webhookEvent.createMany({
    data: { ...event, workspaceId, instagramAccountId, idempotencyKey }, skipDuplicates: true,
  });
  const recorded = await tx.webhookEvent.findUniqueOrThrow({ where, include: { execution: true } });
  if (!inserted.count) return { duplicate: true as const, recorded };

  let contactId: string | undefined;
  if (args.contactExternalId && args.username) {
    const contactKey = { instagramAccountId, externalId: args.contactExternalId };
    await tx.contact.createMany({
      data: { ...contactKey, workspaceId, username: args.username, lastInteractionAt: event.occurredAt },
      skipDuplicates: true,
    });
    await tx.contact.updateMany({
      where: { ...contactKey, lastInteractionAt: { lte: event.occurredAt } },
      data: { username: args.username, lastInteractionAt: event.occurredAt },
    });
    const contact = await tx.contact.findUniqueOrThrow({
      where: { instagramAccountId_externalId: contactKey }, select: { id: true },
    });
    contactId = contact.id;
  }

  const automations = await tx.automation.findMany({
    where: { workspaceId, enabled: true },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }], include: { rule: true },
  });
  return { duplicate: false as const, recorded, contactId, match: matchAutomation(automations, event) };
}
