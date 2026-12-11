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
  // OAuth errors (e.g. Facebook without email) go back to the sign-in page with ?error=
  onAPIError: { errorURL: "/prijava" },
  plugins: [jwt(), nextCookies()],
});

export const enabledProviders = { google: hasGoogle, facebook: hasFacebook };
