"use client";

import Link from "next/link";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";
import { authErrorMessage } from "@/lib/auth-errors";
import { Alert, Button, Field } from "@/components/ui";

export function RequestResetForm() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    // Same answer whether the email exists or not, so nobody can probe for accounts
    await authClient.requestPasswordReset({ email, redirectTo: "/nova-lozinka" });
    setLoading(false);
    setSent(true);
  };

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-3xl font-bold text-navy-950">Zaboravljena lozinka</h1>
        <p className="mt-1 text-navy-500">Upiši email i poslaćemo ti link za novu lozinku.</p>
      </div>
      {sent ? (
        <Alert tone="success">Ako nalog sa adresom {email} postoji, link je poslan. Provjeri i spam folder.</Alert>
      ) : (
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <Field id="email" label="Email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          <Button type="submit" loading={loading} className="h-12">
            Pošalji link
          </Button>
        </form>
      )}
      <Link href="/prijava" className="text-sm font-medium text-navy-600 hover:underline">
        ← Nazad na prijavu
      </Link>
    </div>
  );
}

export function NewPasswordForm({ token, linkError }: { token?: string; linkError?: string }) {
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(linkError ? authErrorMessage(linkError) : "");
  const [done, setDone] = useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!token) return;
    setLoading(true);
    setError("");
    const { error } = await authClient.resetPassword({ newPassword: password, token });
    setLoading(false);
    if (error) return setError(authErrorMessage(error.code, error.status));
    setDone(true);
  };

  if (done) {
    return (
      <div className="flex flex-col gap-4">
        <Alert tone="success">Lozinka je promijenjena. Sad se možeš prijaviti.</Alert>
        <Link href="/prijava" className="font-semibold text-navy-900 underline">
          Idi na prijavu
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-3xl font-bold text-navy-950">Nova lozinka</h1>
      {error && <Alert>{error}</Alert>}
      {token ? (
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <Field
            id="password"
            label="Nova lozinka"
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            hint="Najmanje 8 znakova."
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <Button type="submit" loading={loading} className="h-12">
            Sačuvaj lozinku
          </Button>
        </form>
      ) : (
        <Link href="/zaboravljena-lozinka" className="font-semibold text-navy-900 underline">
          Zatraži novi link
        </Link>
      )}
    </div>
  );
}
