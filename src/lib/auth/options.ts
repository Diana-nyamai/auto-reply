import { createHash, timingSafeEqual } from "node:crypto";
import type { NextAuthOptions } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { z } from "zod";
import { getDb } from "@/lib/db/client";

const credentialsSchema = z.object({ email: z.email().max(254), password: z.string().min(16).max(256) });

function digest(value: string) {
  return createHash("sha256").update(value).digest();
}

export const authOptions: NextAuthOptions = {
  secret: process.env.NEXTAUTH_SECRET,
  session: { strategy: "jwt", maxAge: 60 * 60 * 8 },
  pages: { signIn: "/sign-in" },
  providers: [
    Credentials({
      name: "Workspace owner",
      credentials: { email: { type: "email" }, password: { type: "password" } },
      async authorize(credentials) {
        const input = credentialsSchema.safeParse(credentials);
        const password = process.env.OWNER_PASSWORD;
        const email = process.env.OWNER_EMAIL?.trim().toLowerCase();
        if (!input.success || !email || !password || password.length < 16 ||
            (process.env.NEXTAUTH_SECRET?.length ?? 0) < 32) return null;
        const passwordMatches = timingSafeEqual(digest(input.data.password), digest(password));
        if (!passwordMatches || input.data.email.toLowerCase() !== email) return null;
        return getDb().user.findUnique({ where: { email }, select: { id: true, name: true, email: true } });
      },
    }),
  ],
  callbacks: {
    session({ session, token }) {
      if (session.user && token.sub) session.user.id = token.sub;
      return session;
    },
  },
};
