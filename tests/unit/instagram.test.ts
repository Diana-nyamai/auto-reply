import { createHmac } from "node:crypto";
import { afterEach, expect, it, vi } from "vitest";
import { instagramComments, verifyInstagramSignature } from "@/lib/instagram/webhook";
import { issueInstagramState, verifyInstagramState } from "@/lib/instagram/oauth-state";
import { connectInstagramProfile, subscribeInstagramComments } from "@/lib/instagram/meta-client";

afterEach(() => vi.unstubAllGlobals());

it("requires the signature of the exact webhook bytes", () => {
  const body = Buffer.from('{"text":"copilot ✨"}');
  const signature = "sha256=" + createHmac("sha256", "test").update(body).digest("hex");
  expect(verifyInstagramSignature(body, signature, "test")).toBe(true);
  expect(verifyInstagramSignature(Buffer.concat([body, Buffer.from(" ")]), signature, "test")).toBe(false);
  expect(verifyInstagramSignature(body, null, "test")).toBe(false);
});

it("normalizes both comment formats and skips own comments and other fields", () => {
  const value = { text: "copilot", media: { id: "10" }, from: { id: "20", username: "reader" } };
  const payload = {
    object: "instagram",
    entry: [{ id: "30", time: 1700000000, changes: [
      { field: "comments", value: { ...value, comment_id: "40" } },
      { field: "comments", value: { ...value, id: "41" } },
      { field: "comments", value: { ...value, id: "42", self_ig_scoped_id: "20" } },
      { field: "mentions", value: { ...value, id: "43" } },
    ] }],
  };
  const expected = {
    accountId: "30", mediaId: "10", authorId: "20", username: "reader", text: "copilot",
    occurredAt: new Date(1700000000000),
  };
  expect(instagramComments(payload)).toEqual([
    { ...expected, commentId: "40" }, { ...expected, commentId: "41" },
  ]);
});

it("binds login state to the browser, user, workspace and ten-minute window", () => {
  const now = 1700000000000;
  const state = issueInstagramState("test", "workspace:owner", now);
  expect(verifyInstagramState(state, state, "test", "workspace:owner", now)).toBe(true);
  expect(verifyInstagramState(state, undefined, "test", "workspace:owner", now)).toBe(false);
  expect(verifyInstagramState(state, state, "test", "other:owner", now)).toBe(false);
  expect(verifyInstagramState(state, state, "test", "workspace:other", now)).toBe(false);
  expect(verifyInstagramState(state, state, "test", "workspace:owner", now + 600000)).toBe(false);
});

it("limits Meta writes to the selected account's comments subscription", async () => {
  const config = {
    META_APP_ID: "1", META_CONFIG_ID: "2", META_APP_SECRET: "test",
    META_WEBHOOK_VERIFY_TOKEN: "test", META_GRAPH_VERSION: "v27.0",
    NEXTAUTH_SECRET: "test", NEXTAUTH_URL: "http://localhost:3000",
    INSTAGRAM_TOKEN_KEY: "test", INSTAGRAM_REDIRECT_URI: "https://example.test/api/instagram/connect/callback",
  };
  const requests: string[] = [];
  vi.stubGlobal("fetch", async (url: URL, init?: RequestInit) => {
    requests.push(`${init?.method ?? "GET"} ${url.pathname}`);
    if (url.pathname.endsWith("/access_token")) return Response.json({ access_token: "test" });
    if (url.pathname.endsWith("/me")) return Response.json({ client_business_id: "3" });
    if (url.pathname.endsWith("/assigned_instagram_accounts")) return Response.json({ data: [{ id: "4", username: "creator" }] });
    expect(String(init?.body)).toBe("subscribed_fields=comments");
    return Response.json({ success: true });
  });
  const profile = await connectInstagramProfile(config, "code");
  await subscribeInstagramComments(config, profile.externalId, profile.token);
  expect(requests).toEqual([
    "GET /v27.0/oauth/access_token", "GET /v27.0/me",
    "GET /v27.0/me/assigned_instagram_accounts", "POST /v27.0/4/subscribed_apps",
  ]);
});
