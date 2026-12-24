"use client";

import { useState, useTransition } from "react";
import { useT } from "#i18n";
import { authClient } from "@/lib/auth-client";
import { Alert, Button } from "@/components/ui";

/** First step of deleting the account: the link that finishes it goes to the user's mail */
export function DeleteAccount({ email }: { email: string }) {
  const t = useT();
  const [state, setState] = useState<"idle" | "sent" | "error" | "limit">("idle");
  const [pending, start] = useTransition();

  if (state === "sent") return <Alert tone="success">{t("Poslali smo link na {email}. Otvori ga na ovom uređaju u roku od sat vremena.", { email })}</Alert>;
  return (
    <div className="flex flex-col items-start gap-4">
      {state === "error" && <Alert>{t("Mail nije poslan. Pokušaj ponovo.")}</Alert>}
      {state === "limit" && <Alert>{t("Previše pokušaja. Pokušaj ponovo za sat vremena.")}</Alert>}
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
        {t("Pošalji link za brisanje")}
      </Button>
    </div>
  );
}
