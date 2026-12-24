import type { Action, AutomationInput, SimulatorInput } from "./validation";

export type IncomingEvent = Pick<SimulatorInput, "kind" | "text"> & {
  mediaId: string | null;
  occurredAt: Date;
};

type Candidate = {
  id: string;
  name: string;
  enabled: boolean;
  rule: Omit<AutomationInput, "name" | "enabled"> | null;
};

export function normalizeKeyword(value: string) {
  return value.normalize("NFKC").toLowerCase().trim().replace(/\s+/gu, " ");
}

function hasKeyword(text: string, keyword: string) {
  const escaped = keyword.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?:^|[^\\p{L}\\p{N}\\p{M}])${escaped}(?=$|[^\\p{L}\\p{N}\\p{M}])`, "u").test(text);
}

export function matchAutomation(candidates: Candidate[], event: IncomingEvent) {
  const text = normalizeKeyword(event.text);
  for (const { id, name, enabled, rule } of candidates) {
    if (!enabled || !rule) continue;

    if (rule.trigger === "COMMENT_ON_MEDIA") {
      if (event.kind === "COMMENT" && rule.mediaId && rule.mediaId === event.mediaId) {
        return { id, name, rule, keyword: null };
      }
      continue;
    }

    if ((rule.trigger === "DM_KEYWORD") !== (event.kind === "DM")) continue;
    const keyword = rule.keywords.find((value) => {
      const normalized = normalizeKeyword(value);
      return normalized && hasKeyword(text, normalized);
    });
    if (keyword) return { id, name, rule, keyword };
  }
  return null;
}

const HOUR = 3_600_000;

export function replyBlockReason(event: IncomingEvent, action: Action, now = new Date()) {
  const age = now.getTime() - event.occurredAt.getTime();
  if (!Number.isFinite(age) || age < 0) return "The event timestamp is invalid.";
  if (event.kind === "DM") {
    if (action !== "DM_REPLY") return "This action requires a comment.";
    if (age >= 24 * HOUR) return "The 24-hour DM reply window has closed.";
  } else {
    if (action === "DM_REPLY") return "A comment does not open a standard DM reply window.";
    if ((action === "PRIVATE_REPLY" || action === "PRIVATE_THEN_PUBLIC_REPLY") && age >= 7 * 24 * HOUR) return "The 7-day private reply window has closed.";
  }
  return null;
}
