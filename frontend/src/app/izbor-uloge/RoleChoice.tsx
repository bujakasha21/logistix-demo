"use client";

import { useTransition, useState } from "react";
import { Package, Truck, type LucideIcon } from "lucide-react";
import type { Role } from "@/lib/profile";
import { chooseRole } from "./actions";

const OPTIONS: { role: Role; icon: LucideIcon; title: string; text: string }[] = [
  {
    role: "customer",
    icon: Package,
    title: "Trebam prevoz",
    text: "Selim se ili šaljem nešto veće. Objavljujem zahtjev i biram najbolju ponudu.",
  },
  {
    role: "carrier",
    icon: Truck,
    title: "Ja sam prevoznik",
    text: "Imam vozilo i nudim prevoz. Tražim ture u svom području i šaljem ponude.",
  },
];

export function RoleChoice() {
  const [pending, startTransition] = useTransition();
  const [picked, setPicked] = useState<Role | null>(null);

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {OPTIONS.map((option) => (
        <button
          key={option.role}
          type="button"
          disabled={pending}
          onClick={() => {
            setPicked(option.role);
            startTransition(() => chooseRole(option.role));
          }}
          className="group flex flex-col items-start gap-3 rounded-lg border border-transparent bg-white p-6 text-left transition-colors hover:border-accent-500 disabled:opacity-60"
        >
          <option.icon className="size-8 text-navy-900" strokeWidth={1.5} aria-hidden />
          <span className="text-xl font-bold text-navy-950" style={{ fontStretch: "120%" }}>{option.title}</span>
          <span className="text-sm leading-relaxed text-navy-500">{option.text}</span>
          <span className="mt-auto pt-2 text-sm font-semibold text-navy-900">
            {pending && picked === option.role ? "Spremam…" : "Izaberi"}
          </span>
        </button>
      ))}
    </div>
  );
}
