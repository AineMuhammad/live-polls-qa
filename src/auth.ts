import { DrizzleAdapter } from "@auth/drizzle-adapter";
import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import Nodemailer from "next-auth/providers/nodemailer";
import { db } from "@/db";
import { accounts, sessions, users, verificationTokens } from "@/db/schema";
import { isGoogleAuthEnabled, serverEnv } from "@/lib/env";
import { sendMagicLinkEmail } from "@/server/email/magic-link";

export const MAGIC_LINK_PROVIDER_ID = "nodemailer";

// Config is a function so environment variables are read at request time, not at build time.
export const { handlers, auth, signIn, signOut } = NextAuth(() => {
  const env = serverEnv();
  return {
    adapter: DrizzleAdapter(db, {
      usersTable: users,
      accountsTable: accounts,
      sessionsTable: sessions,
      verificationTokensTable: verificationTokens,
    }),
    // Database sessions can be revoked server-side by deleting the row.
    session: { strategy: "database" },
    trustHost: true,
    pages: {
      signIn: "/signin",
      verifyRequest: "/signin/check-email",
      error: "/signin",
    },
    providers: [
      Nodemailer({
        id: MAGIC_LINK_PROVIDER_ID,
        server: env.EMAIL_SERVER,
        from: env.EMAIL_FROM,
        maxAge: 15 * 60,
        sendVerificationRequest: ({ identifier, url }) => sendMagicLinkEmail({ to: identifier, url }),
      }),
      ...(isGoogleAuthEnabled(env)
        ? [
            Google({
              clientId: env.AUTH_GOOGLE_ID,
              clientSecret: env.AUTH_GOOGLE_SECRET,
              // Google verifies email ownership, so linking to an existing magic-link account is safe.
              allowDangerousEmailAccountLinking: true,
            }),
          ]
        : []),
    ],
    callbacks: {
      session({ session, user }) {
        session.user.id = user.id;
        return session;
      },
    },
  };
});
