"use client";

import Link from "next/link";
import { useState } from "react";
import { authClient, signIn, signUp } from "@/lib/auth-client";
import { authErrorMessage } from "@/lib/auth-errors";
import { Alert, Button, Field } from "@/components/ui";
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
    setError("");
    setUnverified(false);
    // Keep the URL in sync, so refresh and sharing land on the same tab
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
      if (error) return setError(authErrorMessage(error.code));
      return setSentTo(email);
    }

    const { error } = await signIn.email({ email, password, callbackURL: next });
    if (error) {
      setLoading(false);
      if (error.code === "EMAIL_NOT_VERIFIED") setUnverified(true);
      return setError(authErrorMessage(error.code));
    }
    window.location.href = next;
  };

  const resendVerification = async () => {
    setLoading(true);
    await authClient.sendVerificationEmail({ email, callbackURL: next });
    setLoading(false);
    setUnverified(false);
    setSentTo(email);
  };

  if (sentTo) {
    return (
      <div className="flex flex-col gap-4 text-center">
        <div className="mx-auto grid size-14 place-items-center rounded-full bg-accent-500 text-2xl" aria-hidden>
          ✉️
        </div>
        <h1 className="text-2xl font-bold text-navy-950">Provjeri email</h1>
        <p className="text-navy-600">
          Poslali smo link za potvrdu na <strong className="text-navy-900">{sentTo}</strong>. Otvori ga i bićeš
          prijavljen/a.
        </p>
        <button type="button" onClick={() => setSentTo("")} className="text-sm font-medium text-navy-600 underline">
          Pogrešan email? Vrati se nazad
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold text-navy-950">
          {mode === "prijava" ? "Dobro došli nazad" : "Napravi besplatan nalog"}
        </h1>
        <p className="mt-1 text-navy-500">
          {mode === "prijava" ? "Prijavi se da nastaviš." : "Treba ti manje od minute."}
        </p>
      </div>

      <div role="tablist" aria-label="Prijava ili registracija" className="grid grid-cols-2 gap-1 rounded-lg bg-navy-100/70 p-1">
        {(["prijava", "registracija"] as const).map((value) => (
          <button
            key={value}
            role="tab"
            type="button"
            aria-selected={mode === value}
            onClick={() => switchMode(value)}
            className="rounded-md border border-transparent py-2.5 text-sm font-semibold text-navy-500 transition-colors aria-selected:border-accent-500 aria-selected:bg-white aria-selected:text-navy-950"
          >
            {value === "prijava" ? "Prijava" : "Registracija"}
          </button>
        ))}
      </div>

      <SocialButtons next={next} providers={providers} />

      <p className="text-center text-sm text-navy-400">ili emailom</p>

      <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate={false}>
        {error && (
          <Alert>
            {error}
            {unverified && (
              <button type="button" onClick={resendVerification} className="ml-1 font-semibold underline">
                Pošalji link ponovo
              </button>
            )}
          </Alert>
        )}

        {mode === "registracija" && (
          <Field
            id="name"
            label="Ime i prezime"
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
            label="Lozinka"
            type={showPassword ? "text" : "password"}
            autoComplete={mode === "prijava" ? "current-password" : "new-password"}
            required
            minLength={8}
            hint={mode === "registracija" ? "Najmanje 8 znakova." : undefined}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <button
            type="button"
            onClick={() => setShowPassword((v) => !v)}
            className="absolute right-3 top-[34px] rounded-md px-2 py-1.5 text-xs font-semibold text-navy-500 hover:text-navy-900"
            aria-label={showPassword ? "Sakrij lozinku" : "Prikaži lozinku"}
          >
            {showPassword ? "Sakrij" : "Prikaži"}
          </button>
        </div>

        {mode === "prijava" && (
          <Link href="/zaboravljena-lozinka" className="-mt-1 self-end text-sm font-medium text-navy-600 hover:underline">
            Zaboravljena lozinka?
          </Link>
        )}

        <Button type="submit" loading={loading} className="mt-1 h-12">
          {mode === "prijava" ? "Prijavi se" : "Napravi nalog"}
        </Button>

        {mode === "registracija" && (
          <p className="text-center text-xs text-navy-400">
            Registracijom prihvataš{" "}
            <Link href="/uslovi" className="underline">
              uslove korištenja
            </Link>{" "}
            i{" "}
            <Link href="/privatnost" className="underline">
              politiku privatnosti
            </Link>
            .
          </p>
        )}
      </form>
    </div>
  );
}
