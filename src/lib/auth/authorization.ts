export type WorkspaceRole = "OWNER" | "ADMIN" | "MEMBER";

type Membership = { userId: string; workspaceId: string; role: WorkspaceRole };

export function canAccessWorkspace(
  membership: Membership | null,
  userId: string,
  workspaceId: string,
  write = false,
) {
  return Boolean(
    membership &&
    membership.userId === userId &&
    membership.workspaceId === workspaceId &&
    (!write || membership.role === "OWNER" || membership.role === "ADMIN"),
  );
}
