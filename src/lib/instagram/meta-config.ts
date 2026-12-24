import { z } from "zod";

const oauthSchema = z.object({
  META_APP_ID: z.string().regex(/^\d+$/),
  META_CONFIG_ID: z.string().regex(/^\d+$/),
  META_WEBHOOK_VERIFY_TOKEN: z.string().min(24),
  META_APP_SECRET: z.string().min(16),
  INSTAGRAM_REDIRECT_URI: z.url({ protocol: /^https$/ }),
  INSTAGRAM_TOKEN_KEY: z.string().regex(/^[a-f0-9]{64}$/i),
  META_GRAPH_VERSION: z.string().regex(/^v\d+\.\d+$/).default("v27.0"),
  NEXTAUTH_SECRET: z.string().min(32),
  NEXTAUTH_URL: z.url({ protocol: /^https?$/ }),
});

export function instagramOAuthConfig() {
  const input = oauthSchema.safeParse(process.env);
  if (!input.success) return null;
  const callback = new URL(input.data.INSTAGRAM_REDIRECT_URI);
  if (callback.pathname !== "/api/instagram/connect/callback" || callback.search || callback.hash || callback.username || callback.password) {
    return null;
  }
  return input.data;
}

export type InstagramOAuthConfig = NonNullable<ReturnType<typeof instagramOAuthConfig>>;
