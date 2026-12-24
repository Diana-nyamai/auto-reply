import { MockDeliveryError, type InstagramProvider } from "@/lib/instagram/provider";
import type { AutomationInput } from "./validation";

type ReplyRule = Pick<AutomationInput, "action" | "template" | "publicReplyTemplate" | "publicReplyVariants">;

export async function deliverReplies(
  provider: InstagramProvider,
  rule: ReplyRule,
  { targetId, username, forceFailure }: { targetId: string; username: string; forceFailure: boolean },
) {
  const combined = rule.action === "PRIVATE_THEN_PUBLIC_REPLY";
  const confirmation = rule.publicReplyTemplate;
  if (combined && !confirmation) throw new Error("A public reply template is required.");

  let reply: string | undefined;
  let providerActionId: string | undefined;
  let publicReply: string | undefined;
  let publicProviderActionId: string | undefined;
  let failure: MockDeliveryError | undefined;
  try {
    const firstReply = rule.template.replaceAll("{{username}}", username);
    const first = await provider.sendReply({
      targetId, action: rule.action === "PRIVATE_THEN_PUBLIC_REPLY" ? "PRIVATE_REPLY" : rule.action,
      text: firstReply, forceFailure,
    });
    reply = firstReply;
    providerActionId = first.providerActionId;

    if (combined && confirmation) {
      const confirmations = [...new Set([confirmation, ...(rule.publicReplyVariants ?? [])])];
      const selected = confirmations[Math.floor(Math.random() * confirmations.length)];
      const text = selected.replaceAll("{{username}}", username);
      const second = await provider.sendReply({ targetId, action: "PUBLIC_REPLY", text, forceFailure: false });
      publicReply = text;
      publicProviderActionId = second.providerActionId;
    }
  } catch (error) {
    if (!(error instanceof MockDeliveryError)) throw error;
    failure = error;
  }
  const reason = failure && (combined
    ? reply ? "The private reply succeeded. The mock provider rejected the public reply."
      : "The mock provider rejected the private reply. The public reply was skipped."
    : failure.message);
  return { reply, providerActionId, publicReply, publicProviderActionId, reason, failure };
}
