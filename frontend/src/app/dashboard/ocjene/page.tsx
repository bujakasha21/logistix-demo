import type { Metadata } from "next";
import { EyeOff, Star } from "lucide-react";
import { EmptyState, PageHeader } from "@/components/dashboard/PageHeader";
import { ReviewForm } from "@/components/reviews/ReviewForm";
import { getDueReviews, getMyReviews } from "@/lib/dashboard";
import { requireProfile } from "@/lib/profile";
import { formatDate } from "@/lib/requests";
import { formatRating, type Review } from "@/lib/reviews";

export const metadata: Metadata = { title: "Ocjene" };

function Stars({ value }: { value: number }) {
  return (
    <span className="flex items-center gap-0.5" aria-label={`${value} od 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} className={`size-4 ${n <= value ? "fill-accent-500 text-accent-500" : "text-navy-200"}`} strokeWidth={1.5} aria-hidden />
      ))}
    </span>
  );
}

function ReviewItem({ review, given }: { review: Review; given?: boolean }) {
  return (
    <li className="flex flex-col gap-2 px-3 py-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="font-semibold text-navy-950">
          {given ? `Ti o: ${review.other_name}` : review.other_name}
          <span className="ml-3 text-sm font-normal text-navy-500">
            {review.pickup_city} → {review.dropoff_city}
            {review.agreed_date && `, ${formatDate(review.agreed_date)}`}
          </span>
        </p>
        {review.rating ? <Stars value={review.rating} /> : <span className="text-sm font-medium text-red-600">Prevoz nije obavljen</span>}
      </div>
      {review.comment && <p className="text-navy-700">{review.comment}</p>}
    </li>
  );
}

export default async function Page() {
  await requireProfile("/dashboard/ocjene");
  const [due, mine] = await Promise.all([getDueReviews(), getMyReviews()]);
  const nothing = !due.length && !mine.received.length && !mine.given.length && !mine.hidden;

  return (
    <>
      <PageHeader title="Ocjene" text="Ocjene su moguće samo za dogovorene poslove, od dana poslije prevoza." />

      {nothing && (
        <EmptyState
          icon={Star}
          title="Još nema ocjena"
          text="Dan poslije dogovorenog prevoza ovdje odgovaraš da li je obavljen i ocjenjuješ drugu stranu. Ocjene se objave kad obje strane ocijene ili za 14 dana."
        />
      )}

      {due.length > 0 && (
        <section className="mb-12 flex flex-col gap-4">
          <h2 className="text-xl font-semibold text-navy-950">Čeka tvoju ocjenu</h2>
          {due.map(({ offer, as_customer, other_name }) => (
            <ReviewForm key={offer.id} offer={offer} otherName={other_name} aboutCarrier={as_customer} />
          ))}
        </section>
      )}

      {(mine.received.length > 0 || mine.hidden > 0) && (
        <section className="mb-12">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h2 className="text-xl font-semibold text-navy-950">Tvoje ocjene</h2>
            {mine.average !== null && (
              <p className="flex items-center gap-2 text-navy-700">
                <span className="text-3xl font-bold text-navy-950 tabular-nums">{formatRating(mine.average)}</span>
                <Stars value={Math.round(mine.average)} />
                <span className="text-sm text-navy-500">({mine.count})</span>
              </p>
            )}
          </div>
          {mine.hidden > 0 && (
            <p className="mt-4 flex items-start gap-2 rounded-xl bg-card px-4 py-3 text-sm text-navy-700">
              <EyeOff className="mt-0.5 size-4 shrink-0 text-navy-400" aria-hidden />
              {mine.hidden === 1 ? "1 ocjena čeka" : `${mine.hidden} ocjene čekaju`}: vidjećeš je kad i ti ocijeniš taj posao, ili 14 dana poslije prevoza.
            </p>
          )}
          <ul className="card mt-4 flex flex-col divide-y divide-navy-100 p-2 sm:p-3">
            {mine.received.map((r) => (
              <ReviewItem key={r.id} review={r} />
            ))}
          </ul>
        </section>
      )}

      {mine.given.length > 0 && (
        <section>
          <h2 className="text-xl font-semibold text-navy-950">Ocjene koje si dao</h2>
          <ul className="card mt-4 flex flex-col divide-y divide-navy-100 p-2 sm:p-3">
            {mine.given.map((r) => (
              <ReviewItem key={r.id} review={r} given />
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
