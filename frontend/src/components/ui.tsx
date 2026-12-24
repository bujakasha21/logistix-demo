import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { useT } from "#i18n";

const buttonStyles = {
  primary: "bg-accent-500 text-white hover:bg-accent-600",
  secondary: "bg-brand text-white hover:bg-navy-800 dark:hover:bg-navy-100",
  quiet: "bg-navy-100/70 text-navy-900 hover:bg-navy-100",
};

type Variant = keyof typeof buttonStyles;

export function buttonClass(variant: Variant = "primary", extra = "") {
  return `inline-flex items-center justify-center gap-2 rounded-full px-5 py-3 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${buttonStyles[variant]} ${extra}`;
}

export function Button({
  variant = "primary",
  loading = false,
  className = "",
  children,
  ...props
}: ComponentProps<"button"> & { variant?: Variant; loading?: boolean }) {
  return (
    <button {...props} disabled={props.disabled || loading} className={buttonClass(variant, className)}>
      {loading && (
        <span className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden />
      )}
      {children}
    </button>
  );
}

export function ButtonLink({
  variant = "primary",
  className = "",
  ...props
}: ComponentProps<typeof Link> & { variant?: Variant }) {
  return <Link {...props} className={buttonClass(variant, className)} />;
}

export const inputClass =
  "w-full rounded-none border-0 border-b border-navy-200 bg-transparent px-0 py-2.5 text-lg text-navy-950 placeholder:text-navy-300 focus:border-accent-500 aria-[invalid=true]:border-hot";

export const labelClass = "text-sm font-medium text-navy-500";

export function Field({
  label,
  error,
  hint,
  id,
  className = "",
  ...props
}: ComponentProps<"input"> & { label: string; error?: string; hint?: string; id: string }) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className={labelClass}>
        {label}
      </label>
      <input
        id={id}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
        className={`${inputClass} ${className}`}
        {...props}
      />
      {error ? (
        <p id={`${id}-error`} className="text-sm text-hot-ink">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-sm text-navy-400">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

/** Thin line that fills and thickens as the form fills up. Fixed across the top of the page, or inline. */
export function ProgressLine({ value, inline = false }: { value: number; inline?: boolean }) {
  const t = useT();
  const v = Math.min(1, Math.max(0, value));
  return (
    <div
      role="progressbar"
      aria-label={t("Popunjeno")}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(v * 100)}
      className={inline ? "relative h-1.5 w-full" : "fixed inset-x-0 top-0 z-40"}
    >
      <div className={`absolute inset-x-0 top-0 h-px ${inline ? "bg-white/40" : "bg-navy-200"}`} />
      <div
        className="relative bg-accent-500 transition-[width,height] duration-500 ease-out motion-reduce:transition-none"
        style={{ width: `${v * 100}%`, height: `${1 + v * 5}px` }}
      />
    </div>
  );
}

export function Alert({ tone = "error", children }: { tone?: "error" | "success" | "info"; children: ReactNode }) {
  const styles = {
    error: "bg-hot-50 text-hot-ink",
    success: "bg-accent-50 text-accent-ink",
    info: "bg-navy-100/70 text-navy-800",
  };
  return (
    <div role={tone === "error" ? "alert" : "status"} className={`rounded-lg px-4 py-3 text-sm ${styles[tone]}`}>
      {children}
    </div>
  );
}

export function Logo({ light = false }: { light?: boolean }) {
  return (
    <Link href="/" className={`inline-flex items-center text-xl font-extrabold tracking-tight ${light ? "text-white" : "text-navy-900"}`}>
      Logisti
      <span className="ml-0.5 inline-grid size-6 place-items-center rounded-md bg-accent-500 text-base leading-none text-white">
        X
      </span>
    </Link>
  );
}
