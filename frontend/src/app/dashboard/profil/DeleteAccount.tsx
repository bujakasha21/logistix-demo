"use client";

import { useState, useTransition } from "react";
import { authClient } from "@/lib/auth-client";
import { Alert, Button } from "@/components/ui";

/** First step of deleting the account: the link that finishes it goes to the user's mail */
export function DeleteAccount({ email }: { email: string }) {
  const [state, setState] = useState<"idle" | "sent" | "error" | "limit">("idle");
  const [pending, start] = useTransition();

  if (state === "sent") return <Alert tone="success">Poslali smo link na {email}. Otvori ga na ovom uređaju u roku od sat vremena.</Alert>;
  return (
    <div className="flex flex-col items-start gap-4">
      {state === "error" && <Alert>Mail nije poslan. Pokušaj ponovo.</Alert>}
      {state === "limit" && <Alert>Previše pokušaja. Pokušaj ponovo za sat vremena.</Alert>}
      <Button
        type="button"
        variant="quiet"
        loading={pending}
        onClick={() =>
          start(async () => {
            const { error } = await authClient.deleteUser();
            setState(!error ? "sent" : error.status === 429 ? "limit" : "error");
          })
        }
      >
        Pošalji link za brisanje
      </Button>
    </div>
  );
}
