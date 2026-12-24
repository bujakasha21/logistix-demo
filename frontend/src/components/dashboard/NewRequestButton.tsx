import Link from "next/link";
import { Plus } from "lucide-react";
import { useT } from "#i18n";

/** A circle with a plus; on hover or keyboard focus the plus turns and the button slides open to its name */
export function NewRequestButton() {
  const t = useT();
  return (
    <Link
      href="/dashboard/zahtjevi/novi"
      aria-label={t("Novi zahtjev")}
      className="group inline-flex h-10 items-center rounded-full bg-accent-500 text-sm font-semibold text-white transition-colors duration-300 hover:bg-accent-600"
    >
      <span className="grid size-10 shrink-0 place-items-center">
        <Plus className="size-5 transition-transform duration-500 ease-out group-hover:rotate-180 group-focus-visible:rotate-180 motion-reduce:transition-none" aria-hidden />
      </span>
      {/* 0fr to 1fr: the width can animate without knowing how long the text is */}
      <span
        className="grid grid-cols-[0fr] opacity-0 transition-[grid-template-columns,opacity] duration-500 ease-out group-hover:grid-cols-[1fr] group-hover:opacity-100 group-focus-visible:grid-cols-[1fr] group-focus-visible:opacity-100 motion-reduce:transition-none"
        aria-hidden
      >
        <span className="overflow-hidden whitespace-nowrap">
          <span className="pr-5">{t("Novi zahtjev")}</span>
        </span>
      </span>
    </Link>
  );
}
