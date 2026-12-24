import { describe, expect, it } from "vitest";
import { canAccessWorkspace } from "@/lib/auth/authorization";

const owner = { userId: "owner", workspaceId: "studio", role: "OWNER" as const };

describe("workspace authorization", () => {
  it("allows an owner to read and write within their workspace", () => {
    expect(canAccessWorkspace(owner, "owner", "studio")).toBe(true);
    expect(canAccessWorkspace(owner, "owner", "studio", true)).toBe(true);
  });

  it("rejects a missing membership or membership belonging to another user", () => {
    expect(canAccessWorkspace(null, "owner", "studio")).toBe(false);
    expect(canAccessWorkspace(owner, "intruder", "studio")).toBe(false);
  });

  it("rejects access to a different workspace even for owners", () => {
    expect(canAccessWorkspace(owner, "owner", "other", true)).toBe(false);
  });

  it("permits members to read and admins to write", () => {
    const member = { ...owner, role: "MEMBER" as const };
    expect(canAccessWorkspace(member, "owner", "studio")).toBe(true);
    expect(canAccessWorkspace(member, "owner", "studio", true)).toBe(false);
    expect(canAccessWorkspace({ ...member, role: "ADMIN" }, "owner", "studio", true)).toBe(true);
  });
});
