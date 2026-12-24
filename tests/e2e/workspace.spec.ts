import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";

test("overview, navigation, theme and responsive menu", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Overview", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Instagram connection" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Recent activity" })).toBeVisible();
  await page.getByRole("combobox", { name: "Reporting range" }).selectOption("14");
  await page.getByRole("button", { name: "Apply" }).click();
  await expect(page).toHaveURL(/days=14/);
  const html = page.locator("html");
  const themeBefore = await html.getAttribute("class");
  await page.getByRole("button", { name: "Toggle color theme" }).click();
  await expect(html).not.toHaveAttribute("class", themeBefore ?? "");
  await page.reload();
  await expect(html).not.toHaveAttribute("class", themeBefore ?? "");
  await page.getByRole("link", { name: "Analytics", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Keyword performance" })).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Open navigation" }).click();
  await page.getByRole("link", { name: "Contacts", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Contacts", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Open navigation" })).toHaveAttribute("aria-expanded", "false");
});

test("create, edit, simulate, deduplicate, disable and delete a rule", async ({ page }) => {
  const key = randomUUID();
  const name = `Browser flow ${key.slice(0, 8)}`;
  await page.goto("/automations/new");
  await page.getByLabel("Automation name").fill(name);
  await page.getByLabel("Keywords").fill(key);
  await page.getByLabel("Reply template").fill("Hi {{username}}, here is your test reply.");
  await page.getByRole("button", { name: "Create automation" }).click();
  await expect(page.getByRole("heading", { name, exact: true })).toBeVisible();
  const rulePath = new URL(page.url()).pathname;
  await page.getByLabel("Reply template").fill("Thanks, {{username}}.");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByRole("button", { name: "Save changes" })).toBeEnabled();
  await page.reload();
  await expect(page.getByLabel("Reply template")).toHaveValue("Thanks, {{username}}.");

  await page.goto("/simulator");
  await expect(page.getByLabel("Event type", { exact: true })).toHaveValue("COMMENT");
  await page.getByLabel("Event type", { exact: true }).selectOption("DM");
  await page.getByLabel("Instagram username").fill("browser.tester");
  await page.getByLabel("Message", { exact: true }).fill(`Please send ${key}!`);
  await page.getByLabel("Event ID", { exact: true }).fill(key);
  await page.getByRole("button", { name: "Run simulation", exact: true }).click();
  await expect(page.getByText("Thanks, browser.tester.")).toBeVisible();
  await page.getByRole("button", { name: "Run simulation", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Duplicate delivery" })).toBeVisible();

  await page.goto(rulePath);
  await expect(page.getByRole("heading", { name: "Execution history" })).toBeVisible();
  await expect(page.getByText("Thanks, browser.tester.")).toBeVisible();
  await page.getByRole("button", { name: "Disable", exact: true }).click();
  await expect(page.getByText("Automation is disabled.")).toBeVisible();
  await page.getByRole("button", { name: "Enable", exact: true }).click();
  await expect(page.getByText("Automation is active.")).toBeVisible();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await page.getByRole("button", { name: "Confirm delete" }).click();
  await expect(page.getByRole("heading", { name: "Automations", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name })).toHaveCount(0);
});

test("selected-media comments send the private reply before confirming publicly", async ({ page, request }) => {
  const mediaId = randomUUID();
  await page.goto("/automations/new");
  await page.getByLabel("Automation name").fill("Browser media rule");
  await page.getByLabel("Trigger", { exact: true }).selectOption("COMMENT_ON_MEDIA");
  await page.getByLabel("Post or Reel ID").fill(mediaId);
  await page.getByLabel("Reply action").selectOption("PRIVATE_THEN_PUBLIC_REPLY");
  await page.getByLabel("Private reply template", { exact: true }).fill("Private test reply.");
  const confirmations = ["Check your DMs!", "Nice, resources sent!", "Sent you the prompt."];
  await page.getByLabel("Public confirmation", { exact: true }).fill(confirmations[0]);
  await page.getByLabel("Additional public confirmations (optional)", { exact: true }).fill(confirmations.slice(1).join("\n"));
  const creation = page.waitForResponse((response) => response.url().endsWith("/api/automations") && response.request().method() === "POST");
  await page.getByRole("button", { name: "Create automation" }).click();
  const created = await creation;
  expect(created.status()).toBe(201);
  const { id } = await created.json();
  const input = { kind: "COMMENT", eventId: randomUUID(), username: "browser.tester", text: "A comment", mediaId, ageHours: 0, forceFailure: false };
  try {
    const expired = await request.post("/api/instagram/simulate", { data: { ...input, eventId: randomUUID(), ageHours: 168 } });
    expect((await expired.json()).event.execution.status).toBe("BLOCKED");
    const failed = await request.post("/api/instagram/simulate", { data: { ...input, eventId: randomUUID(), forceFailure: true } });
    expect((await failed.json()).event.execution).toMatchObject({ status: "FAILED", reply: null, publicReply: null });
    const unmatched = await request.post("/api/instagram/simulate", { data: { ...input, eventId: randomUUID(), mediaId: "different-media" } });
    expect((await unmatched.json()).event.execution).toBeNull();

    const deliveries = await Promise.all([1, 2].map(() => request.post("/api/instagram/simulate", { data: input })));
    expect(deliveries.map((delivery) => delivery.status()).sort()).toEqual([200, 201]);
    const results = await Promise.all(deliveries.map((delivery) => delivery.json()));
    expect(results[0].event.execution.id).toEqual(results[1].event.execution.id);
    const chosen = results[0].event.execution.publicReply;
    expect(confirmations).toContain(chosen);
    expect(results[0].event.execution).toMatchObject({ status: "SUCCEEDED", reply: "Private test reply." });
    expect(results[1].event.execution.publicReply).toBe(chosen);

    await page.goto(`/automations/${id}`);
    await expect(page.getByText("Private reply: Private test reply.", { exact: true })).toBeVisible();
    await expect(page.getByText(`Public reply: ${chosen}`, { exact: true })).toBeVisible();
  } finally {
    await request.delete(`/api/automations/${id}`);
  }
});
