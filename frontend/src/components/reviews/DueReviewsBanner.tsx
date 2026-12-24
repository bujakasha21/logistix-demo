import Link from "next/link";
import { Star } from "lucide-react";
import { useT } from "#i18n";
import type { DueReview } from "@/lib/dashboard";

/** The day after an agreed job: ask whether it happened and for a rating, on every dashboard page */
export function DueReviewsBanner({ due }: { due: DueReview[] }) {
  const t = useT();
  if (!due.length) return null;
  const [first] = due;
  const day = first.offer.agreed_date ? ` (${t.date(first.offer.agreed_date)})` : "";
  const route = `${first.offer.request.pickup_city} → ${first.offer.request.dropoff_city}${day}`;
  return (
    <Link
      href="/dashboard/ocjene"
      className="mb-6 rounded-2xl flex flex-col gap-3 border border-hot bg-hot-50 px-5 py-4 text-navy-900 hover:bg-hot-50/70 sm:flex-row sm:items-center sm:justify-between"
    >
      <span className="flex items-start gap-3">
        <Star className="mt-0.5 size-5 shrink-0 fill-hot text-hot" aria-hidden />
        <span>
          <span className="font-semibold">{t("Posao {route} je odrađen?", { route })}</span>{" "}
          {t(first.as_customer ? "Ocijeni prevoznika {name} i ostavi komentar." : "Ocijeni korisnika {name} i ostavi komentar.", { name: first.other_name })}
          {due.length > 1 && ` ${t("Čeka još {n}.", { n: due.length - 1 })}`}
        </span>
      </span>
      <span className="shrink-0 text-sm font-semibold text-hot-ink underline underline-offset-4">{t("Ocijeni")}</span>
    </Link>
  );
}
