import type { Metadata } from "next";
import { Phone } from "lucide-react";
import { PageHeader } from "@/components/dashboard/PageHeader";
import { MyLocation, ProblemForm } from "@/components/offers/Roadside";
import { getMyOffers } from "@/lib/dashboard";
import { onRoad } from "@/lib/offers";
import { requireRole } from "@/lib/profile";
import { EMERGENCY, ROAD_SERVICES, telHref } from "@/lib/roadside";

export const metadata: Metadata = { title: "Pomoć na putu" };

/** For a carrier standing on the road: who to call, where they are, and telling the customer */
export default async function Page() {
  await requireRole("carrier", "/dashboard/pomoc");
  const jobs = (await getMyOffers()).filter(onRoad);

  return (
    <>
      <PageHeader title="Pomoć na putu" text="Pozovi pomoć, pročitaj gdje si i javi korisniku da kasniš." />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-2 lg:items-start">
        <div className="flex flex-col gap-6">
          <section className="card flex flex-col gap-5 p-5 sm:p-6" aria-labelledby="pozovi">
            <div className="flex flex-col gap-1">
              <h2 id="pozovi" className="text-lg font-semibold text-navy-950">
                Pozovi pomoć
              </h2>
              <p className="text-sm text-navy-500">Ako ima povrijeđenih, prvo zovi 124.</p>
            </div>
            <ul className="flex flex-col divide-y divide-navy-100">
              {ROAD_SERVICES.map((s) => (
                <li key={s.number} className="flex items-center justify-between gap-3 py-3 first:pt-0">
                  <div>
                    <p className="font-semibold text-navy-950">{s.name}, pomoć na putu</p>
                    <p className="text-sm text-navy-500">
                      Sa stranog broja:{" "}
                      <a href={telHref(s.abroad)} className="whitespace-nowrap underline underline-offset-2 hover:text-navy-950">
                        {s.abroad}
                      </a>
                    </p>
                  </div>
                  <Call name={s.name} number={s.number} />
                </li>
              ))}
              {EMERGENCY.map((s) => (
                <li key={s.number} className="flex items-center justify-between gap-4 py-3 last:pb-0">
                  <p className="font-semibold text-navy-950">{s.name}</p>
                  <Call name={s.name} number={s.number} />
                </li>
              ))}
            </ul>
          </section>
          <MyLocation />
        </div>
        <div className="flex flex-col gap-6">
          {jobs.length ? (
            jobs.map((o) => <ProblemForm key={o.id} offer={o} />)
          ) : (
            <section className="card flex flex-col gap-1 p-5 sm:p-6">
              <h2 className="text-lg font-semibold text-navy-950">Javi korisniku</h2>
              <p className="text-sm text-navy-500">Nemaš turu u toku. Kad u Praćenju označiš da si krenuo, ovdje možeš jednim klikom javiti korisniku da je prevoz stao.</p>
            </section>
          )}
        </div>
      </div>
    </>
  );
}

function Call({ name, number }: { name: string; number: string }) {
  return (
    <a
      href={telHref(number)}
      aria-label={`Pozovi ${name}, ${number}`}
      className="inline-flex shrink-0 items-center gap-2 text-2xl font-bold text-accent-ink tabular-nums hover:text-navy-950"
    >
      <Phone className="size-5" aria-hidden />
      {number}
    </a>
  );
}
