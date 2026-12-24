"use client";

import { useRouter } from "next/navigation";
import { useT } from "#i18n";
import { signOut } from "@/lib/auth-client";
import { releasePush } from "@/lib/push";

export function SignOutButton({ className = "" }: { className?: string }) {
  const t = useT();
  const router = useRouter();
  return (
    <button
      type="button"
      className={className}
      onClick={async () => {
        await releasePush();
        await signOut({
          fetchOptions: {
            onSuccess: () => {
              router.push("/");
              router.refresh();
            },
          },
        });
      }}
    >
      {t("Odjavi se")}
    </button>
  );
}
