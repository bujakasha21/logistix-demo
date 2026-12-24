"use client";

import { useActionState } from "react";
import { useT } from "#i18n";
import { Alert, Button } from "@/components/ui";
import { deleteAccount } from "./actions";

export function ConfirmDelete({ token }: { token: string }) {
  const t = useT();
  const [error, action, pending] = useActionState(deleteAccount.bind(null, token), null);
  return (
    <form action={action} className="flex flex-col items-start gap-4">
      {error && <Alert>{error}</Alert>}
      <Button type="submit" loading={pending}>
        {t("Obriši nalog zauvijek")}
      </Button>
    </form>
  );
}
