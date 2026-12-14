import Link from "next/link";
import { Star } from "lucide-react";
import type { DueReview } from "@/lib/dashboard";
import { formatDate } from "@/lib/requests";

/** The day after an agreed job: ask whether it happened and for a rating, on every dashboard page */
export function DueReviewsBanner({ due }: { due: DueReview[] }) {
  if (!due.length) return null;
  const [first] = due;
  const route = `${first.offer.request.pickup_city} → ${first.offer.request.dropoff_city}`;
  return (
    <Link
      href="/dashboard/ocjene"
      className="mb-8 flex flex-col gap-3 border border-accent-500 bg-accent-50 px-5 py-4 text-navy-900 hover:bg-accent-50/70 sm:flex-row sm:items-center sm:justify-between"
    >
      <span className="flex items-start gap-3">
        <Star className="mt-0.5 size-5 shrink-0 fill-accent-500 text-accent-500" aria-hidden />
        <span>
          <span className="font-semibold">
            Posao {route}
            {first.offer.agreed_date && ` (${formatDate(first.offer.agreed_date)})`} je odrađen?
          </span>{" "}
          Ocijeni {first.as_customer ? "prevoznika" : "korisnika"} {first.other_name} i ostavi komentar.
          {due.length > 1 && ` Čeka još ${due.length - 1}.`}
        </span>
      </span>
      <span className="shrink-0 text-sm font-semibold text-accent-ink underline underline-offset-4">Ocijeni</span>
    </Link>
  );
}
