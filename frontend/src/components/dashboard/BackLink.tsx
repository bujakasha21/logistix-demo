import Link from "next/link";
import { ArrowLeft } from "lucide-react";

/** "← Moje prijave" above a page's title */
export function BackLink({ href, children }: { href: string; children: string }) {
  return (
    <Link href={href} className="flex w-fit items-center gap-2 text-sm font-medium text-navy-500 hover:text-icon-hover">
      <ArrowLeft className="size-4" aria-hidden />
      {children}
    </Link>
  );
}
