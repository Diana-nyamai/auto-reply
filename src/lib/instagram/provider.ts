import type { Action } from "@/lib/automation/validation";

type Reply = { targetId: string; action: Exclude<Action, "PRIVATE_THEN_PUBLIC_REPLY">; text: string; forceFailure: boolean };

export interface InstagramProvider {
  readonly name: "MOCK" | "LIVE";
  sendReply(input: Reply): Promise<{ providerActionId: string }>;
}

export class MockDeliveryError extends Error {}

export const mockInstagramProvider: InstagramProvider = {
  name: "MOCK",
  async sendReply(input) {
    if (input.forceFailure) throw new MockDeliveryError("The mock provider rejected this reply.");
    return { providerActionId: `mock:${input.action}:${input.targetId}` };
  },
};
