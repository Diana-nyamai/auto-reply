import { getDb } from "@/lib/db/client";
import { normalizeKeyword } from "./engine";
import type { AutomationInput } from "./validation";

export function listAutomations(workspaceId: string) {
  return getDb().automation.findMany({
    where: { workspaceId },
    orderBy: [{ updatedAt: "desc" }, { id: "asc" }],
    include: { rule: true, _count: { select: { executions: true } } },
  });
}

export function getAutomation(workspaceId: string, id: string) {
  return getDb().automation.findUnique({ where: { id, workspaceId }, include: { rule: true } });
}

function ruleData({ trigger, action, keywords, mediaId, template, publicReplyTemplate, publicReplyVariants }: AutomationInput) {
  return {
    trigger, action, template,
    publicReplyTemplate: action === "PRIVATE_THEN_PUBLIC_REPLY" ? publicReplyTemplate : null,
    publicReplyVariants: action === "PRIVATE_THEN_PUBLIC_REPLY" ? publicReplyVariants ?? [] : [],
    keywords: trigger === "COMMENT_ON_MEDIA" ? [] : [...new Set(keywords.map(normalizeKeyword))],
    mediaId: trigger === "COMMENT_ON_MEDIA" ? mediaId : null,
  };
}

export function createAutomation(workspaceId: string, input: AutomationInput) {
  return getDb().automation.create({
    data: { workspaceId, name: input.name, enabled: input.enabled, rule: { create: ruleData(input) } },
    include: { rule: true },
  });
}

export function updateAutomation(workspaceId: string, id: string, input: AutomationInput | { enabled: boolean }) {
  const data = "name" in input
    ? { name: input.name, enabled: input.enabled, rule: { upsert: { create: ruleData(input), update: ruleData(input) } } }
    : { enabled: input.enabled };
  return getDb().automation.update({ where: { id, workspaceId }, data, include: { rule: true } });
}
