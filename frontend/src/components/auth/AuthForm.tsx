"use client";

import Link from "next/link";
import { useState } from "react";
import { useT } from "#i18n";
import { authClient, signIn, signUp } from "@/lib/auth-client";
import { startProgress } from "@/components/loading/ProgressLine";
import { authErrorMessage } from "@/lib/auth-errors";
import { Alert, Button, Field, ProgressLine } from "@/components/ui";
import { SocialButtons } from "./SocialButtons";

type Mode = "prijava" | "registracija";

export function AuthForm({
  mode: initialMode,
  next,
  oauthError,
  providers,
}: {
  mode: Mode;
  next: string;
  oauthError?: string;
  providers: { google: boolean; facebook: boolean };
}) {
  const t = useT();
  const [mode, setMode] = useState<Mode>(initialMode);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(oauthError ? authErrorMessage(oauthError) : "");
  const [unverified, setUnverified] = useState(false);
  const [sentTo, setSentTo] = useState("");

  const switchMode = (value: Mode) => {
    setMode(value);
    document.title = `${t(value === "prijava" ? "Prijava" : "Registracija")} | LogistiX`;
    setError("");
    setUnverified(false);
    window.history.replaceState(null, "", `/${value}${next !== "/dashboard" ? `?next=${encodeURIComponent(next)}` : ""}`);
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError("");
    setUnverified(false);
    setLoading(true);

    if (mode === "registracija") {
      const { error } = await signUp.email({ name: name.trim(), email, password, callbackURL: next });
      setLoading(false);
      if (error) return setError(authErrorMessage(error.code, error.status));
      return setSentTo(email);
    }

    const { error } = await signIn.email({ email, password, callbackURL: next });
    if (error) {
      setLoading(false);
      if (error.code === "EMAIL_NOT_VERIFIED") setUnverified(true);
      return setError(authErrorMessage(error.code, error.status));
    }
    startProgress();
    window.location.href = next;
  };

  const resendVerification = async () => {
    setLoading(true);
    const { error } = await authClient.sendVerificationEmail({ email, callbackURL: next });
    setLoading(false);
    if (error) return setError(authErrorMessage(error.code, error.status));
    setUnverified(false);
    setSentTo(email);
  };

  // Account details are the first part of sign-up; role and carrier details fill the rest of the line
  const accountProgress =
    ((name.trim().length >= 2 ? 1 : 0) + (/\S+@\S+\.\S+/.test(email) ? 1 : 0) + (password.length >= 8 ? 1 : 0)) / 3;

  if (sentTo) {
    return (
      <div className="flex flex-col gap-4">
        {mode === "registracija" && <ProgressLine value={0.3} />}
        <h1 className="text-3xl font-bold text-navy-950">{t("Provjeri email")}</h1>
        <p className="text-lg text-navy-600">
          {t("Link za potvrdu je poslan na")} <strong className="font-semibold text-navy-950">{sentTo}</strong>.
        </p>
        <button type="button" onClick={() => setSentTo("")} className="self-start text-sm font-medium text-navy-500 underline underline-offset-4">
          {t("Pogrešan email")}
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-8">
      {mode === "registracija" && <ProgressLine value={accountProgress * 0.3} />}
      <h1 className="text-3xl font-bold text-navy-950">{t(mode === "prijava" ? "Prijava" : "Napravi nalog")}</h1>

      <SocialButtons next={next} providers={providers} />

      <p className="text-sm text-navy-400">{t("ili emailom")}</p>

      <form onSubmit={handleSubmit} className="flex flex-col gap-6">
        {error && (
          <Alert>
            {t(error)}
            {unverified && (
              <button type="button" onClick={resendVerification} className="ml-1 font-semibold underline">
                {t("Pošalji link ponovo")}
              </button>
            )}
          </Alert>
        )}

        {mode === "registracija" && (
          <Field
            id="name"
            label={t("Ime i prezime")}
            autoComplete="name"
            required
            minLength={2}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        )}
        <Field
          id="email"
          label="Email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <div className="relative">
          <Field
            id="password"
            label={t("Lozinka")}
            type={showPassword ? "text" : "password"}
            autoComplete={mode === "prijava" ? "current-password" : "new-password"}
            required
            minLength={8}
            placeholder={mode === "registracija" ? t("najmanje 8 znakova") : undefined}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <button
            type="button"
            onClick={() => setShowPassword((v) => !v)}
            className="absolute right-0 bottom-2.5 px-1 py-1 text-xs font-semibold text-navy-400 hover:text-navy-900"
            aria-label={t(showPassword ? "Sakrij lozinku" : "Prikaži lozinku")}
          >
            {t(showPassword ? "Sakrij" : "Prikaži")}
          </button>
        </div>

        {mode === "prijava" && (
          <Link href="/zaboravljena-lozinka" className="-mt-3 self-end text-sm text-navy-500 hover:text-navy-900">
            {t("Zaboravljena lozinka?")}
          </Link>
        )}

        <Button type="submit" loading={loading} className="h-12">
          {t(mode === "prijava" ? "Prijavi se" : "Napravi nalog")}
        </Button>

        {mode === "registracija" && (
          <p className="text-xs text-navy-400">
            {t("Registracijom prihvataš")}{" "}
            <Link href="/uslovi" className="underline">
              {t("uslove korištenja")}
            </Link>{" "}
            {t("i")}{" "}
            <Link href="/privatnost" className="underline">
              {t("politiku privatnosti")}
            </Link>
            .
          </p>
        )}
      </form>

      <p className="text-sm text-navy-500">
        {t(mode === "prijava" ? "Nemaš nalog?" : "Već imaš nalog?")}{" "}
        <button
          type="button"
          onClick={() => switchMode(mode === "prijava" ? "registracija" : "prijava")}
          className="font-semibold text-navy-950 underline decoration-accent-500 decoration-2 underline-offset-4"
        >
          {t(mode === "prijava" ? "Registruj se" : "Prijavi se")}
        </button>
      </p>
    </div>
  );
}
