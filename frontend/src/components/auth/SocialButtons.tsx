"use client";

import { useState } from "react";
import { useT } from "#i18n";
import { signIn } from "@/lib/auth-client";
import { Button } from "@/components/ui";
import { msg } from "@/lib/i18n/core";

type Provider = "google" | "facebook";

const LABELS: Record<Provider, string> = { google: msg("Nastavi sa Google"), facebook: msg("Nastavi sa Facebook") };

function ProviderIcon({ provider }: { provider: Provider }) {
  if (provider === "google") {
    return (
      <svg viewBox="0 0 24 24" className="size-5" aria-hidden>
        <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
        <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23z" />
        <path fill="#FBBC05" d="M5.84 14.09A6.6 6.6 0 0 1 5.49 12c0-.73.13-1.43.35-2.09V7.07H2.18A11 11 0 0 0 1 12c0 1.78.43 3.45 1.18 4.93l3.66-2.84z" />
        <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15A10.6 10.6 0 0 0 12 1 11 11 0 0 0 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className="size-5" aria-hidden>
      <path fill="#1877F2" d="M24 12a12 12 0 1 0-13.9 11.9v-8.4H7.1V12h3V9.4c0-3 1.8-4.7 4.5-4.7 1.3 0 2.7.2 2.7.2v3h-1.5c-1.5 0-2 .9-2 1.9V12h3.4l-.5 3.5h-2.9v8.4A12 12 0 0 0 24 12z" />
    </svg>
  );
}

export function SocialButtons({ next, providers }: { next: string; providers: Record<Provider, boolean> }) {
  const t = useT();
  const [pending, setPending] = useState<Provider | null>(null);

  const start = async (provider: Provider) => {
    setPending(provider);
    // New users pick their role first; returning users go where they were headed
    await signIn.social({ provider, callbackURL: next, newUserCallbackURL: "/izbor-uloge" });
  };

  return (
    <div className="grid gap-3">
      {(["google", "facebook"] as const).map((provider) => (
        <Button
          key={provider}
          type="button"
          variant="quiet"
          className="h-12"
          loading={pending === provider}
          disabled={!providers[provider] || pending !== null}
          onClick={() => start(provider)}
        >
          {pending !== provider && <ProviderIcon provider={provider} />}
          {t(LABELS[provider])}
        </Button>
      ))}
      {(!providers.google || !providers.facebook) && process.env.NODE_ENV === "development" && (
        <p className="text-center text-xs text-navy-400">
          {t("Razvoj: prijava preko {list} čeka ključeve u", {
            list: [!providers.google && t("Googlea"), !providers.facebook && t("Facebooka")].filter(Boolean).join(` ${t("i")} `),
          })}{" "}
          <code>.env.local</code>.
        </p>
      )}
    </div>
  );
}
