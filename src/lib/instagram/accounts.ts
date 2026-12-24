import { getDb } from "@/lib/db/client";

export function getMockAccount(workspaceId: string) {
  return getDb().instagramAccount.findUnique({
    where: { provider_externalId: { provider: "MOCK", externalId: workspaceId } },
    select: { id: true, username: true, status: true, updatedAt: true, provider: true, workspaceId: true },
  });
}

export function setMockConnection(workspaceId: string, connected: boolean) {
  return getDb().instagramAccount.upsert({
    where: { provider_externalId: { provider: "MOCK", externalId: workspaceId } },
    create: {
      workspaceId,
      provider: "MOCK",
      externalId: workspaceId,
      username: "studio.preview",
      status: connected ? "CONNECTED" : "DISCONNECTED",
    },
    update: { status: connected ? "CONNECTED" : "DISCONNECTED" },
    select: { username: true, status: true, updatedAt: true },
  });
}

export function getLiveAccounts(workspaceId: string) {
  return getDb().instagramAccount.findMany({
    where: { workspaceId, provider: "LIVE" },
    orderBy: { updatedAt: "desc" },
    select: { id: true, username: true, status: true, tokenExpiresAt: true },
  });
}
