import { z } from "zod";

export const triggers = ["DM_KEYWORD", "COMMENT_KEYWORD", "COMMENT_ON_MEDIA"] as const;
export const actions = ["DM_REPLY", "PUBLIC_REPLY", "PRIVATE_REPLY", "PRIVATE_THEN_PUBLIC_REPLY"] as const;
export const eventKinds = ["DM", "COMMENT"] as const;

export type Trigger = typeof triggers[number];
export type Action = typeof actions[number];

export const triggerLabels: Record<Trigger, string> = {
  DM_KEYWORD: "DM contains a keyword",
  COMMENT_KEYWORD: "Comment contains a keyword",
  COMMENT_ON_MEDIA: "Any comment on a post or Reel",
};

export const actionLabels: Record<Action, string> = {
  DM_REPLY: "Send a DM reply",
  PUBLIC_REPLY: "Reply publicly",
  PRIVATE_REPLY: "Send a private reply",
  PRIVATE_THEN_PUBLIC_REPLY: "Send a private reply, then reply publicly",
};

export function actionsForTrigger(trigger: Trigger): readonly Action[] {
  return trigger === "DM_KEYWORD" ? ["DM_REPLY"] : ["PUBLIC_REPLY", "PRIVATE_REPLY", "PRIVATE_THEN_PUBLIC_REPLY"];
}

export const automationSchema = z.object({
  name: z.string().trim().min(1, "Enter a name.").max(80),
  enabled: z.boolean(),
  trigger: z.enum(triggers),
  keywords: z.array(z.string().trim().min(1).max(60)).max(20),
  mediaId: z.string().trim().max(120).nullable(),
  action: z.enum(actions),
  template: z.string().trim().min(1, "Enter a reply.").max(1000),
  publicReplyTemplate: z.string().trim().max(1000).nullish(),
  publicReplyVariants: z.array(z.string().trim().min(1).max(1000)).max(9, "Enter up to nine additional confirmations.").optional(),
}).superRefine((input, context) => {
  if (input.trigger !== "COMMENT_ON_MEDIA" && !input.keywords.length) {
    context.addIssue({ code: "custom", path: ["keywords"], message: "Enter at least one keyword." });
  }
  if (input.trigger === "COMMENT_ON_MEDIA" && !input.mediaId) {
    context.addIssue({ code: "custom", path: ["mediaId"], message: "Enter a post or Reel ID." });
  }
  if (input.action === "PRIVATE_THEN_PUBLIC_REPLY" && !input.publicReplyTemplate) {
    context.addIssue({ code: "custom", path: ["publicReplyTemplate"], message: "Enter a public confirmation." });
  }
  if (!actionsForTrigger(input.trigger).includes(input.action)) {
    context.addIssue({ code: "custom", path: ["action"], message: "Choose an action supported by this trigger." });
  }
});

export type AutomationInput = z.infer<typeof automationSchema>;

export const simulatorSchema = z.object({
  eventId: z.string().trim().min(1).max(120).regex(/^[\w.-]+$/, "Use letters, numbers, periods, hyphens or underscores."),
  kind: z.enum(eventKinds),
  username: z.string().trim().min(1).max(30).regex(/^[a-zA-Z0-9._]+$/, "Enter an Instagram username without @."),
  text: z.string().trim().min(1, "Enter a message or comment.").max(2000),
  mediaId: z.string().trim().max(120),
  ageHours: z.number().int().min(0).max(720),
  forceFailure: z.boolean(),
});

export type SimulatorInput = z.infer<typeof simulatorSchema>;
