import "dotenv/config";
import { getDb } from "../src/lib/db/client";
import { DEMO_EMAIL, DEMO_SLUG } from "../src/lib/auth/demo";
import { type Action, type Trigger } from "../src/lib/automation/validation";

const db = getDb();

const examples: { name: string; trigger: Trigger; keywords: string[]; action: Action; template: string; enabled: boolean }[] = [
  { name: "Send the starter guide", trigger: "DM_KEYWORD", keywords: ["guide"], action: "DM_REPLY", template: "Hey {{username}}! Thanks for asking about the starter guide.", enabled: true },
  { name: "Reply to pricing comments", trigger: "COMMENT_KEYWORD", keywords: ["price"], action: "PRIVATE_REPLY", template: "Hi {{username}}! Happy to talk through pricing with you.", enabled: true },
  { name: "Welcome new inquiries", trigger: "DM_KEYWORD", keywords: ["hello"], action: "DM_REPLY", template: "Hi {{username}}! What can I help you with?", enabled: true },
  { name: "Workshop waitlist", trigger: "COMMENT_KEYWORD", keywords: ["workshop"], action: "PUBLIC_REPLY", template: "Thanks for your interest, {{username}}!", enabled: false },
];

async function seed() {
  const ownerEmail = process.env.OWNER_EMAIL?.trim().toLowerCase();
  if (ownerEmail && ownerEmail !== DEMO_EMAIL) {
    await db.$transaction(async (tx) => {
      const owner = await tx.user.upsert({ where: { email: ownerEmail }, create: { email: ownerEmail, name: "Workspace owner" }, update: {} });
      await tx.workspace.upsert({
        where: { slug: `owner-${owner.id}` },
        create: { name: "My workspace", slug: `owner-${owner.id}`, ownerId: owner.id, members: { create: { userId: owner.id, role: "OWNER" } } },
        update: {},
      });
    });
  }

  if (process.env.AUTO_REPLY_DEMO !== "true" || process.env.NODE_ENV === "production") return;
  await db.$transaction(async (tx) => {
    if (await tx.workspace.findUnique({ where: { slug: DEMO_SLUG } })) return;

    const owner = await tx.user.upsert({ where: { email: DEMO_EMAIL }, create: { email: DEMO_EMAIL, name: "Alex Morgan" }, update: {} });
    const workspace = await tx.workspace.create({
      data: { name: "Creator Studio", slug: DEMO_SLUG, ownerId: owner.id, members: { create: { userId: owner.id, role: "OWNER" } } },
    });
    const workspaceId = workspace.id;
    const account = await tx.instagramAccount.create({
      data: { workspaceId, externalId: workspaceId, username: "creator.studio", status: "CONNECTED" },
    });
    const automations = await Promise.all(examples.map(({ name, enabled, ...rule }) =>
      tx.automation.create({ data: { workspaceId, name, enabled, rule: { create: rule } } })));
    const people = ["maya.creates", "jordanlee", "studio.nora", "samdesigns", "kay.writes", "miles.chen", "alexandra.c", "niki.studio"];
    const dates = [10, 18, 14, 23, 18, 27, 24];
    const now = Date.now();
    const today = new Date().setUTCHours(0, 0, 0, 0);
    const contacts = await Promise.all(people.map((username, index) => tx.contact.create({
      data: { workspaceId, instagramAccountId: account.id, externalId: username, username, lastInteractionAt: new Date(now - (index + 1) * 300_000) },
    })));

    for (const [day, count] of dates.entries()) {
      for (let index = 0; index < count; index++) {
        const latest = day === 6;
        const createdAt = new Date(latest ? now - (count - index) * 300_000 : today - (6 - day) * 86_400_000 + (10 + index * 0.4) * 3_600_000);
        const position = (day + index) % 3;
        const automation = automations[position];
        const example = examples[position];
        const kind = example.trigger === "DM_KEYWORD" ? "DM" : "COMMENT";
        const text = ["Could you send the guide?", "What’s the price?", "Hello! Love your work."][position];
        const status = index === 4 || (latest && index === 21) ? "FAILED" : index === 6 ? "BLOCKED" : "SUCCEEDED";
        const contact = contacts[index % contacts.length];
        await tx.webhookEvent.create({
          data: {
            workspaceId, instagramAccountId: account.id, contactId: contact.id,
            idempotencyKey: `${kind}:sample-${day}-${index}`, kind, text,
            createdAt, occurredAt: createdAt, status: "PROCESSED",
            execution: {
              create: {
                workspaceId, automationId: automation.id, automationName: automation.name,
                matchedKeyword: example.keywords[0], action: example.action, status, createdAt,
                reply: status === "SUCCEEDED" ? example.template.replaceAll("{{username}}", contact.username) : null,
                reason: status === "FAILED" ? "The mock provider rejected this reply." : status === "BLOCKED" ? "The reply window has closed." : null,
              },
            },
          },
        });
      }
    }
  }, { timeout: 20_000 });
}

seed().catch((error) => {
  console.error(error);
  process.exitCode = 1;
}).finally(async () => db.$disconnect());
