import { betterAuth } from "better-auth";
import { nextCookies } from "better-auth/next-js";
import { jwt } from "better-auth/plugins";
import { Pool } from "pg";
import type { T } from "./i18n/core";
import { getT } from "./i18n/server";
import { sendMail } from "./mail";
import { removeImage } from "./uploads";

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

const hasGoogle = Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
const hasFacebook = Boolean(process.env.FACEBOOK_CLIENT_ID && process.env.FACEBOOK_CLIENT_SECRET);

const hello = (t: T, name: string) => t("Zdravo {name},", { name: name.split(" ")[0] });

export const auth = betterAuth({
  baseURL: process.env.BETTER_AUTH_URL,
  database: pool,
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    requireEmailVerification: true,
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: async ({ user, url }) => {
      const t = await getT();
      await sendMail({
        t,
        to: user.email,
        subject: t("Nova lozinka – LogistiX"),
        greeting: hello(t, user.name),
        title: t("Postavi novu lozinku"),
        text: t("Klikni na dugme i upiši novu lozinku. Link važi 1 sat."),
        button: { label: t("Nova lozinka"), url },
        note: t("Ako nisi tražio/la novu lozinku, ignoriši ovaj mail. Stara i dalje važi."),
      });
    },
  },
  emailVerification: {
    sendOnSignUp: true,
    // Signing in with an unverified email sends a fresh link (covers accounts made before mail worked)
    sendOnSignIn: true,
    autoSignInAfterVerification: true,
    sendVerificationEmail: async ({ user, url }) => {
      const t = await getT();
      await sendMail({
        t,
        to: user.email,
        subject: t("Potvrdi email – LogistiX"),
        greeting: hello(t, user.name),
        title: t("Potvrdi svoju email adresu"),
        text: t("Još jedan klik i nalog je spreman. Poslije potvrde te odmah prijavljujemo."),
        button: { label: t("Potvrdi email"), url },
        note: t("Ako nisi otvorio/la nalog na LogistiX-u, ignoriši ovaj mail."),
      });
    },
  },
  user: {
    deleteUser: {
      enabled: true,
      deleteTokenExpiresIn: 60 * 60,
      // The mail leads to our own page with a button, not straight to the deletion
      sendDeleteAccountVerification: async ({ user, token }) => {
        const t = await getT();
        await sendMail({
          t,
          to: user.email,
          subject: t("Brisanje naloga – LogistiX"),
          greeting: hello(t, user.name),
          title: t("Brisanje naloga"),
          text: t("Na sljedećoj stranici piše šta se briše, a nalog se briše tek kad tamo potvrdiš. Link važi 1 sat."),
          button: { label: t("Nastavi na brisanje"), url: `${process.env.BETTER_AUTH_URL}/dashboard/profil/obrisi?token=${token}` },
          note: t("Ako nisi tražio/la brisanje, ignoriši ovaj mail. Nalog ostaje kakav jeste."),
        });
      },
      // Our data first: if the API refuses (a transport is agreed), the sign-in stays too
      beforeDelete: async () => {
        const { apiFetch } = await import("./session");
        const files = await apiFetch<{ vehicles: string[]; requests: string[]; reports: string[] }>("/me", { method: "DELETE" });
        await Promise.all([
          ...files.vehicles.map((url) => removeImage("vehicles", url)),
          ...files.requests.map((url) => removeImage("requests", url)),
          ...files.reports.map((url) => removeImage("reports", url)),
        ]);
      },
      afterDelete: (user) => removeImage("avatars", user.image),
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
      "/delete-user": { window: 60 * 60, max: 5 },
    },
  },
  // OAuth errors (e.g. Facebook without email) go back to the sign-in page with ?error=
  onAPIError: { errorURL: "/prijava" },
  plugins: [jwt(), nextCookies()],
});

export const enabledProviders = { google: hasGoogle, facebook: hasFacebook };
