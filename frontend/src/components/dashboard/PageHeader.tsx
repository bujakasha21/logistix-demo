import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { ButtonLink } from "@/components/ui";

export function PageHeader({ title, text, action }: { title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-2xl font-bold text-navy-950 sm:text-3xl">{title}</h1>
        {text && <p className="mt-1 text-navy-500">{text}</p>}
      </div>
      {action}
    </div>
  );
}

/** Empty list: say why it is empty and what to do next. */
export function EmptyState({
  icon: Icon,
  title,
  text,
  action,
}: {
  icon: LucideIcon;
  title: string;
  text: string;
  action?: { href: string; label: string };
}) {
  return (
    <div className="card flex flex-col items-start gap-3 px-6 py-12 sm:px-10">
      <span className="grid size-12 place-items-center bg-hot-50 text-hot-ink">
        <Icon className="size-6" strokeWidth={1.75} aria-hidden />
      </span>
      <h2 className="text-xl font-bold text-navy-950">{title}</h2>
      <p className="max-w-md text-navy-500">{text}</p>
      {action && (
        <ButtonLink href={action.href} className="mt-2">
          {action.label}
        </ButtonLink>
      )}
    </div>
  );
}
