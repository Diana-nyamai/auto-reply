import { getDb } from "./client";

const DAY = 86_400_000;
const executionSelect = {
  id: true, automationId: true, automationName: true, action: true, status: true,
  createdAt: true, matchedKeyword: true, reply: true, reason: true, publicReply: true,
} as const;

export function getActivity(workspaceId: string, take = 50) {
  return getDb().webhookEvent.findMany({
    where: { workspaceId },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take,
    select: {
      id: true, kind: true, text: true, status: true, createdAt: true, idempotencyKey: true,
      contact: { select: { username: true } },
      instagramAccount: { select: { provider: true } },
      execution: { select: executionSelect },
    },
  });
}

export function getHistory(workspaceId: string, automationId: string) {
  return getDb().automationExecution.findMany({
    where: { workspaceId, automationId },
    select: { ...executionSelect, webhookEvent: { select: { text: true, kind: true, contact: { select: { username: true } } } } },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: 50,
  });
}

export function getContacts(workspaceId: string) {
  return getDb().contact.findMany({
    where: { workspaceId },
    orderBy: [{ lastInteractionAt: "desc" }, { id: "desc" }],
    take: 100,
    select: { id: true, username: true, lastInteractionAt: true, _count: { select: { events: true } } },
  });
}

export function getContact(workspaceId: string, id: string) {
  return getDb().contact.findUnique({
    where: { id, workspaceId },
    select: {
      id: true, username: true, lastInteractionAt: true,
      events: {
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take: 50,
        select: { id: true, kind: true, text: true, createdAt: true, execution: { select: executionSelect } },
      },
    },
  });
}

export function reportingRange(value: string | undefined) {
  return value === "14" ? 14 : value === "30" ? 30 : 7;
}

export async function getReport(workspaceId: string, days: number) {
  const db = getDb();
  const now = new Date();
  const midnight = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const start = midnight - (days - 1) * DAY;
  const where = { workspaceId, createdAt: { gte: new Date(start), lt: new Date(midnight + DAY) } };
  const [total, active, events, executions] = await Promise.all([
    db.automation.count({ where: { workspaceId } }),
    db.automation.count({ where: { workspaceId, enabled: true } }),
    db.webhookEvent.count({ where: { ...where, instagramAccount: { provider: "MOCK" } } }),
    db.automationExecution.findMany({
      where: { ...where, status: { not: "MATCHED" }, webhookEvent: { instagramAccount: { provider: "MOCK" } } },
      select: { createdAt: true, status: true, matchedKeyword: true },
    }),
  ]);

  const trend = Array.from({ length: days }, (_, index) => ({
    date: new Date(start + index * DAY),
    succeeded: 0, failed: 0, blocked: 0,
  }));
  const byKeyword = new Map<string, { succeeded: number; failed: number; blocked: number }>();
  const totals = { succeeded: 0, failed: 0, blocked: 0 };
  for (const execution of executions) {
    const status = execution.status === "SUCCEEDED" ? "succeeded" : execution.status === "FAILED" ? "failed" : "blocked";
    const day = Math.floor((execution.createdAt.getTime() - start) / DAY);
    trend[day][status]++;
    totals[status]++;
    if (execution.matchedKeyword) {
      const keyword = byKeyword.get(execution.matchedKeyword) ?? { succeeded: 0, failed: 0, blocked: 0 };
      keyword[status]++;
      byKeyword.set(execution.matchedKeyword, keyword);
    }
  }
  return {
    total, active, events, executions: executions.length, ...totals, trend,
    keywords: [...byKeyword.entries()].sort(([, a], [, b]) =>
      (b.succeeded + b.failed + b.blocked) - (a.succeeded + a.failed + a.blocked)),
  };
}
