"use client";

import { useTransition } from "react";
import { useT } from "#i18n";
import { ArrowLeftRight } from "lucide-react";
import type { Role } from "@/lib/profile";
import { switchRole } from "./actions";

export function RoleSwitch({ role }: { role: Role }) {
  const t = useT();
  const [pending, start] = useTransition();
  const other = role === "customer" ? "carrier" : "customer";
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => start(() => switchRole(other))}
      className="flex w-full items-center justify-between gap-4 rounded-lg border border-transparent bg-navy-50 p-5 text-left hover:border-accent-500/60 disabled:opacity-60"
    >
      <span>
        <span className="block font-semibold text-navy-950">
          {t(other === "carrier" ? "Postani prevoznik" : "Prebaci se na korisnika")}
        </span>
        <span className="mt-0.5 block text-sm text-navy-500">
          {t(other === "carrier" ? "Šalji ponude za ture sa svojim vozilom." : "Objavljuj zahtjeve za prevoz.")} {t("Podaci ostaju sačuvani.")}
        </span>
      </span>
      <ArrowLeftRight className="size-5 shrink-0 text-accent-ink" aria-hidden />
    </button>
  );
}
