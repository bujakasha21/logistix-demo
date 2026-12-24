"use client";

import { useRouter } from "next/navigation";
import { useT } from "#i18n";
import { signOut } from "@/lib/auth-client";

export function SignOutButton({ className = "" }: { className?: string }) {
  const t = useT();
  const router = useRouter();
  return (
    <button
      type="button"
      className={className}
      onClick={() =>
        signOut({
          fetchOptions: {
            onSuccess: () => {
              router.push("/");
              router.refresh();
            },
          },
        })
      }
    >
      {t("Odjavi se")}
    </button>
  );
}
