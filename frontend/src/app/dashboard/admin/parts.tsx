import Form from "next/form";
import Link from "next/link";
import { Search } from "lucide-react";
import { inputClass } from "@/components/ui";

/** Filter links above an admin list */
export function ViewTabs<V extends string>({ views, current, href }: { views: Record<V, { label: string }>; current: V; href: (view: V) => string }) {
  return (
    <nav aria-label="Prikaz" className="flex flex-wrap gap-1">
      {(Object.keys(views) as V[]).map((v) => (
        <Link
          key={v}
          href={href(v)}
          aria-current={v === current ? "page" : undefined}
          className="px-3 py-1.5 text-sm font-medium text-navy-600 hover:bg-navy-50 aria-[current=page]:bg-deep aria-[current=page]:text-white"
        >
          {views[v].label}
        </Link>
      ))}
    </nav>
  );
}

/** The search ends up in the URL. `view`: the filter to keep */
export function SearchForm({ q, view, placeholder }: { q: string; view: string | null; placeholder: string }) {
  return (
    <Form action="" data-progress className="relative sm:w-80" role="search">
      {view && <input type="hidden" name="prikaz" value={view} />}
      <Search className="pointer-events-none absolute top-1/2 left-0 size-4 -translate-y-1/2 text-navy-400" aria-hidden />
      <input name="q" defaultValue={q} placeholder={placeholder} aria-label="Pretraga" className={`${inputClass} pl-6`} />
    </Form>
  );
}
