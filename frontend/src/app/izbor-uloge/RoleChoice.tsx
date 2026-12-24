"use client";

import { useState, useTransition } from "react";
import { useT } from "#i18n";
import { Package, Truck, type LucideIcon } from "lucide-react";
import { ProgressLine } from "@/components/ui";
import { msg } from "@/lib/i18n/core";
import type { Role } from "@/lib/profile";
import { chooseRole } from "./actions";

const OPTIONS: { role: Role; icon: LucideIcon; title: string; text: string }[] = [
  { role: "customer", icon: Package, title: msg("Trebam prevoz"), text: msg("Objavljujem šta treba prevesti i biram ponudu.") },
  { role: "carrier", icon: Truck, title: msg("Ja sam prevoznik"), text: msg("Imam vozilo i šaljem ponude za ture u svom kraju.") },
];

export function RoleChoice({ name }: { name: string }) {
  const t = useT();
  const [pending, startTransition] = useTransition();
  const [picked, setPicked] = useState<Role | null>(null);

  return (
    <div className="flex flex-col gap-10">
      <ProgressLine value={picked === "customer" ? 1 : picked === "carrier" ? 0.4 : 0.3} />
      <h1 className="text-3xl font-bold text-navy-950 sm:text-4xl">{t("{name}, kako ćeš koristiti LogistiX?", { name })}</h1>

      <div className="grid gap-3 sm:grid-cols-2">
        {OPTIONS.map(({ role, icon: Icon, title, text }) => (
          <button
            key={role}
            type="button"
            disabled={pending}
            aria-pressed={picked === role}
            onClick={() => {
              setPicked(role);
              startTransition(() => chooseRole(role));
            }}
            className="flex flex-col items-start gap-3 rounded-lg border border-transparent bg-navy-50 p-6 text-left transition-colors hover:border-accent-500/60 disabled:opacity-60 aria-pressed:border-accent-500"
          >
            <Icon className="size-7 text-navy-900" strokeWidth={1.5} aria-hidden />
            <span className="text-xl font-bold text-navy-950">{t(title)}</span>
            <span className="text-navy-500">{t(text)}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
