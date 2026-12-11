"use client";

import { useActionState } from "react";
import { CityInput } from "@/components/form/CityInput";
import { Alert, Button, Field } from "@/components/ui";
import { updateProfile, type ProfileState } from "./actions";

export function ProfileForm({ phone, city }: { phone: string | null; city: string | null }) {
  const [state, action, pending] = useActionState<ProfileState, FormData>(updateProfile, {});
  return (
    <form action={action} className="flex flex-col gap-8">
      {state.ok && <Alert tone="success">Sačuvano.</Alert>}
      {state.error && <Alert>{state.error}</Alert>}
      <div className="grid gap-8 sm:grid-cols-2">
        <Field id="phone" name="phone" type="tel" label="Telefon" autoComplete="tel" placeholder="061 234 567" defaultValue={phone ?? ""}
          hint="Vidi ga samo onaj s kim dogovoriš posao." />
        <CityInput name="city" label="Grad" defaultValue={city ?? ""} required={false} />
      </div>
      <Button type="submit" loading={pending} className="sm:self-start">
        Sačuvaj
      </Button>
    </form>
  );
}
