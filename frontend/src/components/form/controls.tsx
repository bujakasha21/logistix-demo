import type { ComponentProps, ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { inputClass, labelClass } from "@/components/ui";

/** A radio or checkbox drawn as a card with an icon; the accent border marks the choice. */
export function Tile({ icon: Icon, label, text, input }: { icon: LucideIcon; label: string; text?: string; input: ReactNode }) {
  return (
    <label className="rounded-xl group flex cursor-pointer flex-col gap-3 border border-navy-100 p-4 text-left transition-colors hover:border-navy-300 has-[:checked]:border-accent-500 has-[:focus-visible]:border-accent-500 has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-60">
      {input}
      <Icon className="size-6 text-navy-300 transition-colors group-has-[:checked]:text-accent-ink" strokeWidth={1.5} aria-hidden />
      <span>
        <span className="block font-semibold text-navy-950">{label}</span>
        {text && <span className="mt-0.5 block text-sm text-navy-500">{text}</span>}
      </span>
    </label>
  );
}

/** Quick-pick button (e.g. "3.500 kg"); aria-pressed marks the current value. */
export const pillClass =
  "rounded-full border border-navy-100 px-3.5 py-1.5 text-sm font-medium text-navy-600 transition-colors hover:border-navy-300 aria-pressed:border-accent-500 aria-pressed:text-navy-950";

export function Switch({ label, text, ...input }: { label: string; text?: string } & ComponentProps<"input">) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4 has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-60">
      <span>
        <span className="block font-medium text-navy-950">{label}</span>
        {text && <span className="block text-sm text-navy-500">{text}</span>}
      </span>
      <input type="checkbox" role="switch" className="peer sr-only" {...input} />
      <span
        aria-hidden
        className="relative h-6 w-11 shrink-0 rounded-full bg-navy-100 transition-colors peer-checked:bg-accent-500 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent-500 after:absolute after:top-1 after:left-1 after:size-4 after:rounded-full after:bg-surface after:transition-transform peer-checked:after:translate-x-5"
      />
    </label>
  );
}

/** Number field with its unit on the right, e.g. kg or m³. */
export function UnitInput({ id, label, unit, error, ...input }: { id: string; label: string; unit: string; error?: string } & ComponentProps<"input">) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className={labelClass}>
        {label}
      </label>
      <div className="relative">
        <input id={id} type="number" inputMode="decimal" min={0} aria-invalid={Boolean(error)} className={`${inputClass} pr-10`} {...input} />
        <span className="pointer-events-none absolute right-0 bottom-3 text-sm text-navy-400">{unit}</span>
      </div>
      {error && <p className="text-sm text-hot-ink">{error}</p>}
    </div>
  );
}
