import { betterAuth } from "better-auth";
import { nextCookies } from "better-auth/next-js";
import { jwt } from "better-auth/plugins";
import { Pool } from "pg";
import { sendMail } from "./mail";

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

const hasGoogle = Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
const hasFacebook = Boolean(process.env.FACEBOOK_CLIENT_ID && process.env.FACEBOOK_CLIENT_SECRET);

export const auth = betterAuth({
  baseURL: process.env.BETTER_AUTH_URL,
  database: pool,
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    requireEmailVerification: true,
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: async ({ user, url }) => {
      await sendMail({
        to: user.email,
        subject: "Nova lozinka – LogistiX",
        text: `Zdravo ${user.name},\n\nOtvori link da postaviš novu lozinku (važi 1 sat):\n${url}\n\nAko nisi tražio/la novu lozinku, ignoriši ovaj mail.`,
      });
    },
  },
  emailVerification: {
    sendOnSignUp: true,
    // Signing in with an unverified email sends a fresh link (covers accounts made before mail worked)
    sendOnSignIn: true,
    autoSignInAfterVerification: true,
    sendVerificationEmail: async ({ user, url }) => {
      await sendMail({
        to: user.email,
        subject: "Potvrdi email – LogistiX",
        text: `Zdravo ${user.name},\n\nOtvori link da potvrdiš email adresu:\n${url}`,
      });
    },
  },
  socialProviders: {
    ...(hasGoogle && {
      google: {
        clientId: process.env.GOOGLE_CLIENT_ID!,
        clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
      },
    }),
    ...(hasFacebook && {
      facebook: {
        clientId: process.env.FACEBOOK_CLIENT_ID!,
        clientSecret: process.env.FACEBOOK_CLIENT_SECRET!,
      },
    }),
  },
  account: {
    accountLinking: {
      enabled: true,
      trustedProviders: ["google", "facebook"],
    },
  },
  databaseHooks: {
    account: {
      create: {
        // Someone may have registered another person's email with a password.
        // When the real owner then signs in with Google/Facebook, that password must not survive.
        after: async (account) => {
          if (account.providerId === "credential") return;
          await pool.query(
            `DELETE FROM account a USING "user" u
             WHERE a."userId" = u.id AND u.id = $1 AND a."providerId" = 'credential' AND u."emailVerified" = false`,
            [account.userId],
          );
        },
      },
    },
  },
  // Limits per IP address, kept in the database so a restart does not reset them.
  // Better Auth turns this on only in production; we want it in development too, to see it work.
  rateLimit: {
    enabled: process.env.AUTH_RATE_LIMIT !== "off",
    storage: "database",
    window: 60,
    max: 100,
    customRules: {
      // Guessing passwords: 10 tries per 15 minutes
      "/sign-in/email": { window: 15 * 60, max: 10 },
      "/sign-up/email": { window: 60 * 60, max: 5 },
      // Mails cost money and annoy people: 5 per hour
      "/request-password-reset": { window: 60 * 60, max: 5 },
      "/send-verification-email": { window: 60 * 60, max: 5 },
    },
  },
  // OAuth errors (e.g. Facebook without email) go back to the sign-in page with ?error=
  onAPIError: { errorURL: "/prijava" },
  plugins: [jwt(), nextCookies()],
});

export const enabledProviders = { google: hasGoogle, facebook: hasFacebook };
