import { describe, expect, it } from "vitest";
import { matchAutomation, replyBlockReason } from "@/lib/automation/engine";
import { automationSchema, type AutomationInput } from "@/lib/automation/validation";

const now = new Date("2026-01-01T12:00:00Z");
const dm = { kind: "DM" as const, text: "Hello, STARTER   kit!", occurredAt: now, mediaId: null };
const comment = { ...dm, kind: "COMMENT" as const, mediaId: "reel-123" };
const input: AutomationInput = {
  name: "Send the kit", enabled: true, trigger: "DM_KEYWORD", keywords: ["starter kit"],
  mediaId: null, action: "DM_REPLY", template: "Here’s the starter kit.",
};
const rule = { id: "rule", name: input.name, enabled: input.enabled, rule: input };
const byMedia = { ...rule, rule: { ...input, trigger: "COMMENT_ON_MEDIA" as const, mediaId: "reel-123", action: "PUBLIC_REPLY" as const } };

describe("automation matching", () => {
  it("matches a whole phrase case-insensitively across repeated whitespace", () => {
    expect(matchAutomation([rule], dm)?.keyword).toBe("starter kit");
    expect(matchAutomation([rule], { ...dm, text: "RestartER kit" })).toBeNull();
    expect(matchAutomation([rule], { ...dm, text: "starter kits" })).toBeNull();
  });

  it("matches Unicode and treats regex punctuation literally", () => {
    const special = { ...rule, rule: { ...input, keywords: ["café", "c++"] } };
    expect(matchAutomation([special], { ...dm, text: "Try CAFE\u0301!" })?.keyword).toBe("café");
    expect(matchAutomation([special], { ...dm, text: "Try C++." })?.keyword).toBe("c++");
    expect(matchAutomation([special], { ...dm, text: "Try c." })).toBeNull();
  });

  it("selects the first enabled candidate", () => {
    expect(matchAutomation([{ ...rule, enabled: false }, { ...rule, id: "second" }, rule], dm)?.id).toBe("second");
  });

  it("distinguishes DM keywords from comment keywords", () => {
    const commentRule = { ...rule, rule: { ...input, trigger: "COMMENT_KEYWORD" as const, action: "PRIVATE_REPLY" as const } };
    expect(matchAutomation([rule], comment)).toBeNull();
    expect(matchAutomation([commentRule], comment)?.keyword).toBe("starter kit");
    expect(matchAutomation([commentRule], dm)).toBeNull();
  });

  it("requires the selected media ID for an any-comment rule", () => {
    expect(matchAutomation([byMedia], comment)?.keyword).toBeNull();
    expect(matchAutomation([byMedia], { ...comment, mediaId: "other" })).toBeNull();
    expect(matchAutomation([byMedia], dm)).toBeNull();
  });

  it("rejects incompatible actions and missing trigger conditions", () => {
    expect(automationSchema.safeParse(input).success).toBe(true);
    expect(automationSchema.safeParse({ ...input, action: "PRIVATE_REPLY" }).success).toBe(false);
    expect(automationSchema.safeParse({ ...input, keywords: [] }).success).toBe(false);
    expect(automationSchema.safeParse({ ...byMedia.rule, mediaId: null }).success).toBe(false);
  });
});

describe("reply eligibility", () => {
  const age = (hours: number) => new Date(now.getTime() - hours * 3_600_000);
  it("permits a standard DM inside the 24-hour window", () => {
    expect(replyBlockReason({ ...dm, occurredAt: age(23.99) }, "DM_REPLY", now)).toBeNull();
    expect(replyBlockReason({ ...dm, occurredAt: age(24) }, "DM_REPLY", now)).toMatch(/24-hour/);
  });

  it("permits one eligible private reply inside the seven-day window", () => {
    expect(replyBlockReason({ ...comment, occurredAt: age(167.99) }, "PRIVATE_REPLY", now)).toBeNull();
    expect(replyBlockReason({ ...comment, occurredAt: age(168) }, "PRIVATE_REPLY", now)).toMatch(/7-day/);
  });

  it("permits a public reply to a comment and blocks incompatible or future events", () => {
    expect(replyBlockReason({ ...comment, occurredAt: age(200) }, "PUBLIC_REPLY", now)).toBeNull();
    expect(replyBlockReason(comment, "DM_REPLY", now)).toMatch(/does not open/);
    expect(replyBlockReason(dm, "PUBLIC_REPLY", now)).toMatch(/requires a comment/);
    expect(replyBlockReason({ ...dm, occurredAt: age(-1) }, "DM_REPLY", now)).toMatch(/timestamp/);
  });
});
