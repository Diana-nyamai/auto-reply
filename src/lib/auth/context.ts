import { cache } from "react";
import { getServerSession } from "next-auth";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getDb } from "@/lib/db/client";
import { authOptions } from "./options";
import { canAccessWorkspace } from "./authorization";

import { DEMO_EMAIL, DEMO_SLUG } from "./demo";

export const getWorkspaceContext = cache(async () => {
  const host = (await headers()).get("host") ?? "";
  const demo = process.env.NODE_ENV === "development" &&
    process.env.AUTO_REPLY_DEMO === "true" &&
    /^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(host);
  const userId = demo
    ? (await getDb().user.findUnique({ where: { email: DEMO_EMAIL }, select: { id: true } }))?.id
    : (await getServerSession(authOptions))?.user.id;

  if (!userId) return null;

  const membership = await getDb().workspaceMember.findFirst({
    where: { userId, workspace: demo ? { slug: DEMO_SLUG } : { slug: { not: DEMO_SLUG } } },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    include: {
      workspace: { select: { id: true, name: true, slug: true } },
      user: { select: { id: true, name: true, email: true } },
    },
  });

  if (!membership || !canAccessWorkspace(membership, userId, membership.workspace.id)) return null;
  return {
    workspace: membership.workspace,
    user: membership.user,
    role: membership.role,
    canWrite: canAccessWorkspace(membership, userId, membership.workspace.id, true),
    demo,
  };
});

export async function requireWorkspace() {
  const context = await getWorkspaceContext();
  if (!context) redirect("/sign-in");
  return context;
}
