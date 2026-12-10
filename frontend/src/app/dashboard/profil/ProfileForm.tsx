"use client";

import { useActionState } from "react";
import { Alert, Button, Field } from "@/components/ui";
import { updateProfile, type ProfileState } from "./actions";

export function ProfileForm({ phone, city }: { phone: string | null; city: string | null }) {
  const [state, action, pending] = useActionState<ProfileState, FormData>(updateProfile, {});
  return (
    <form action={action} className="flex flex-col gap-4">
      {state.ok && <Alert tone="success">Sačuvano.</Alert>}
      {state.error && <Alert>{state.error}</Alert>}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="phone" name="phone" type="tel" label="Telefon" autoComplete="tel" placeholder="06x xxx xxx" defaultValue={phone ?? ""}
          hint="Vidljiv tek kad dogovorite posao." />
        <Field id="city" name="city" label="Grad" autoComplete="address-level2" defaultValue={city ?? ""} />
      </div>
      <Button type="submit" loading={pending} className="sm:self-start">
        Sačuvaj
      </Button>
    </form>
  );
}
