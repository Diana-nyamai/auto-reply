import { expect, it, vi } from "vitest";
import { deliverReplies } from "@/lib/automation/delivery";
import { replyBlockReason } from "@/lib/automation/engine";
import { automationSchema } from "@/lib/automation/validation";
import { MockDeliveryError } from "@/lib/instagram/provider";

const rule = {
  action: "PRIVATE_THEN_PUBLIC_REPLY" as const,
  template: "Hi {{username}}, here is your link.",
  publicReplyTemplate: "Check your DMs, {{username}}!",
};
const input = { targetId: "comment-id", username: "creator", forceFailure: false };

it("requires both templates and a comment trigger", () => {
  const automation = { ...rule, name: "Send a link", enabled: true, trigger: "COMMENT_KEYWORD", keywords: ["link"], mediaId: null };
  expect(automationSchema.safeParse(automation).success).toBe(true);
  expect(automationSchema.safeParse({ ...automation, publicReplyTemplate: " " }).success).toBe(false);
  expect(automationSchema.safeParse({ ...automation, trigger: "DM_KEYWORD" }).success).toBe(false);
});

it("waits for the private reply before posting the confirmation", async () => {
  let completePrivate!: (value: { providerActionId: string }) => void;
  const pendingPrivate = new Promise<{ providerActionId: string }>((resolve) => { completePrivate = resolve; });
  const sendReply = vi.fn().mockReturnValueOnce(pendingPrivate).mockResolvedValueOnce({ providerActionId: "public" });
  const result = deliverReplies({ name: "MOCK", sendReply }, rule, input);
  expect(sendReply.mock.calls.map(([reply]) => reply.action)).toEqual(["PRIVATE_REPLY"]);
  completePrivate({ providerActionId: "private" });
  await expect(result).resolves.toMatchObject({ reply: "Hi creator, here is your link.", publicReply: "Check your DMs, creator!" });
  expect(sendReply.mock.calls.map(([reply]) => reply.action)).toEqual(["PRIVATE_REPLY", "PUBLIC_REPLY"]);
});

it("skips the public step when the private reply fails", async () => {
  const sendReply = vi.fn().mockRejectedValue(new MockDeliveryError("Rejected"));
  const result = await deliverReplies({ name: "MOCK", sendReply }, rule, { ...input, forceFailure: true });
  expect(sendReply).toHaveBeenCalledTimes(1);
  expect(result.reason).toContain("public reply was skipped");
  expect(result.publicReply).toBeUndefined();
});

it("keeps the delivered private reply if the public step fails", async () => {
  const sendReply = vi.fn().mockResolvedValueOnce({ providerActionId: "private" }).mockRejectedValueOnce(new MockDeliveryError("Rejected"));
  const result = await deliverReplies({ name: "MOCK", sendReply }, rule, input);
  expect(result.providerActionId).toBe("private");
  expect(result.reply).toBe("Hi creator, here is your link.");
  expect(result.publicReply).toBeUndefined();
  expect(result.reason).toContain("private reply succeeded");
});

it("blocks the sequence when the comment is outside the private reply window", () => {
  const now = new Date("2026-01-08T00:00:00Z");
  const event = { kind: "COMMENT" as const, mediaId: "reel", text: "link", occurredAt: new Date("2026-01-01T00:00:00Z") };
  expect(replyBlockReason(event, rule.action, now)).toMatch(/7-day/);
});

it("selects one public confirmation from the saved variants and renders its username", async () => {
  const random = vi.spyOn(Math, "random").mockReturnValue(0.9);
  try {
    const sendReply = vi.fn().mockResolvedValue({ providerActionId: "mock" });
    const result = await deliverReplies({ name: "MOCK", sendReply }, {
      ...rule,
      publicReplyVariants: ["Resources sent!", "Sent you the prompt, {{username}}!"],
    }, input);
    expect(sendReply).toHaveBeenCalledTimes(2);
    expect(sendReply).toHaveBeenLastCalledWith(expect.objectContaining({
      action: "PUBLIC_REPLY", text: "Sent you the prompt, creator!",
    }));
    expect(result.publicReply).toBe("Sent you the prompt, creator!");
  } finally {
    random.mockRestore();
  }
});
