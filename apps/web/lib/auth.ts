import NextAuth, { getServerSession, type NextAuthOptions } from "next-auth";
import GoogleProvider from "next-auth/providers/google";
import Credentials from "next-auth/providers/credentials";
import argon2 from "argon2";
import { PrismaAdapter } from "@next-auth/prisma-adapter";
import { prisma } from "@repo/db";
import { credentialsLoginSchema } from "@repo/zod";
import { normalizeIdentifier } from "./auth-identifier";

export const authOptions: NextAuthOptions = {
  adapter: PrismaAdapter(prisma),
  session: { strategy: "database", maxAge: 24 * 60 * 60 },
  pages: {
    signIn: "/auth/login",
  },
  callbacks: {
    session({ session, user }) {
      if (session.user) {
        session.user.id = user.id;
      }

      return session;
    },
  },
  providers: [
    GoogleProvider({
      clientId:
        process.env.AUTH_GOOGLE_ID ?? process.env.GOOGLE_CLIENT_ID ?? "",
      clientSecret:
        process.env.AUTH_GOOGLE_SECRET ?? process.env.GOOGLE_CLIENT_SECRET ?? "",
    }),
    Credentials({
      name: "Email or phone",
      credentials: {
        identifier: {},
        password: {},
      },
      async authorize(credentials) {
        const parsed = credentialsLoginSchema.safeParse({
          identifier: String(credentials?.identifier ?? ""),
          password: String(credentials?.password ?? ""),
        });

        if (!parsed.success) return null;

        const identifier = normalizeIdentifier(parsed.data.identifier);
        const password = parsed.data.password;

        const user = await prisma.user.findFirst({
          where: {
            OR: [{ email: identifier }, { phoneNumber: identifier }],
          },
        });

        if (!user?.password) return null;

        const isValid = await argon2.verify(user.password, password);
        if (!isValid) return null;

        return user;
      },
    }),
  ],
};

export function auth() {
  return getServerSession(authOptions);
}

export default NextAuth(authOptions);
