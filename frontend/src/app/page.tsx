import Link from "next/link";
import {
  BadgeCheck,
  Boxes,
  BrickWall,
  Car,
  ChevronDown,
  HandCoins,
  Package,
  Refrigerator,
  Scale,
  Sofa,
  Star,
  Trash2,
  Truck,
} from "lucide-react";
import { ButtonLink } from "@/components/ui";
import { HowItWorks } from "@/components/home/HowItWorks";
import { RouteForm } from "@/components/home/RouteForm";
import { SiteHeader } from "@/components/home/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { getSession } from "@/lib/session";
import { MAJOR_CITIES as CITIES } from "@/lib/places";
import { formatNumber } from "@/lib/format";

// Free Pexels photo: a truck on a mountain road
const HERO_PHOTO = "https://images.pexels.com/photos/8994766/pexels-photo-8994766.jpeg?auto=compress&cs=tinysrgb&w=2000";

const API_URL = process.env.API_URL ?? process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8000";

type Stats = { carriers: number; completed_jobs: number; cities: number };

// Real numbers only; while there are none, the section stays hidden
async function getStats(): Promise<Stats | null> {
  try {
    const res = await fetch(`${API_URL}/stats/public`, { next: { revalidate: 300 } });
    if (!res.ok) return null;
    const stats: Stats = await res.json();
    return stats.carriers > 0 ? stats : null;
  } catch {
    return null;
  }
}

const CATEGORIES = [
  { icon: Truck, label: "Selidbe", text: "Stan, kuća ili kancelarija" },
  { icon: Sofa, label: "Namještaj", text: "Jedan komad ili više njih" },
  { icon: Refrigerator, label: "Bijela tehnika", text: "Frižider, veš mašina, šporet" },
  { icon: BrickWall, label: "Građevinski materijal", text: "Blokovi, crijep, pijesak" },
  { icon: Car, label: "Vozila", text: "Šlep i auto-prikolica" },
  { icon: Boxes, label: "Palete i roba", text: "Za firme i radnje" },
  { icon: Trash2, label: "Odvoz otpada", text: "Šut i stari namještaj" },
  { icon: Package, label: "Ostalo", text: "Opiši šta ti treba" },
];


const REASONS = [
  { icon: HandCoins, title: "Besplatno", text: "Objava zahtjeva i slanje ponuda ne koštaju ništa." },
  { icon: Scale, title: "Ponude jedna pored druge", text: "Cijena, termin i ocjena prevoznika na jednom ekranu, bez dopisivanja sa deset oglasa." },
  { icon: Star, title: "Ocjene samo od stvarnih poslova", text: "Ocijeniti se može tek poslije završenog posla, a ocjene se objave kad obje strane ocijene." },
  { icon: BadgeCheck, title: "Kontakt tek kad se dogovorite", text: "Tvoj broj telefona vidi samo prevoznik čiju ponudu prihvatiš." },
];

const FAQ = [
  {
    q: "Koliko košta korištenje LogistiX-a?",
    a: "Ništa. Objava zahtjeva je besplatna za korisnike, a slanje ponuda za prevoznike. Cijenu prevoza dogovaraš direktno sa prevoznikom kroz njegovu ponudu.",
  },
  {
    q: "Kako znam da je prevoznik pouzdan?",
    a: "Na profilu vidiš ocjene onih koji su stvarno radili s njim, broj završenih poslova i oznaku „potvrđena firma“ ako je firma provjerena.",
  },
  {
    q: "Moram li se registrovati da objavim zahtjev?",
    a: "Da, kratko. Nalog napraviš emailom, Google ili Facebook nalogom, da bi ti prevoznici mogli poslati ponude.",
  },
  {
    q: "U kojim gradovima radite?",
    a: "U cijeloj Bosni i Hercegovini. Prevoznik bira područje u kojem vozi, a tvoj zahtjev vide prevoznici kojima je polazište ili odredište u tom području.",
  },
  {
    q: "Mogu li biti prevoznik ako nemam firmu?",
    a: "Možeš. Prevoznik može biti fizičko lice ili firma. Firme mogu dobiti oznaku „potvrđena firma“ poslije provjere ID broja.",
  },
];

export default async function Home() {
  const [session, stats] = await Promise.all([getSession(), getStats()]);

  return (
    <>
      <SiteHeader signedIn={Boolean(session)} />

      <main>
        {/* Hero: a road through the hills, darkened so the text and the route form carry the page */}
        <section className="relative isolate on-brand overflow-hidden bg-brand pt-36 pb-20 text-white sm:pt-48 sm:pb-28">
          <div
            aria-hidden
            className="absolute inset-0 -z-20 bg-cover bg-[70%_center]"
            style={{ backgroundImage: `url(${HERO_PHOTO})` }}
          />
          <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-r from-navy-950/95 via-navy-950/75 to-navy-950/30" />
          <div aria-hidden className="absolute inset-x-0 bottom-0 -z-10 h-1/3 bg-gradient-to-t from-navy-950/80 to-transparent" />
          <div className="mx-auto max-w-6xl px-5 sm:px-8">
            <h1 className="max-w-5xl text-[2.9rem] leading-[1.02] font-light tracking-[-0.03em] sm:text-7xl lg:text-[6.5rem]">
              Prevoz po cijeloj BiH, od jednog kauča do cijele selidbe.
            </h1>
            <p className="mt-8 max-w-xl text-xl leading-relaxed text-navy-100 sm:text-2xl">
              Upiši odakle i dokle. Prevoznici iz tog kraja ti pošalju cijenu, a ti izabereš.
            </p>

            <div className="mt-14 max-w-4xl">
              <RouteForm />
            </div>

            <p className="mt-6 text-navy-300">
              Voziš kombi ili kamion?{" "}
              <Link href="/registracija" className="font-semibold text-white underline decoration-accent-500 decoration-2 underline-offset-4">
                Registruj se kao prevoznik
              </Link>
            </p>
          </div>
        </section>

        {/* How it works */}
        <section id="kako-radi" className="scroll-mt-6 py-20 sm:py-28">
          <div className="mx-auto max-w-6xl px-5 sm:px-8">
            <h2 className="text-4xl font-light tracking-[-0.03em] text-navy-950 sm:text-6xl">Kako radi</h2>
            <div className="mt-10">
              <HowItWorks />
            </div>
          </div>
        </section>

        {/* Categories */}
        <section className="bg-surface py-20 sm:py-28">
          <div className="mx-auto max-w-6xl px-5 sm:px-8">
            <h2 className="text-4xl font-light tracking-[-0.03em] text-navy-950 sm:text-6xl">Šta prevozimo</h2>
            <ul className="mt-12 grid grid-cols-2 gap-x-6 gap-y-10 lg:grid-cols-4">
              {CATEGORIES.map(({ icon: Icon, label, text }) => (
                <li key={label}>
                  <Link href="/dashboard/zahtjevi/novi" className="group -m-2 flex flex-col gap-3 rounded-lg p-2">
                    <Icon className="size-8 text-navy-900" strokeWidth={1.5} aria-hidden />
                    <span>
                      <span className="block text-lg font-bold text-navy-950 decoration-accent-500 decoration-2 underline-offset-4 group-hover:underline">
                        {label}
                      </span>
                      <span className="mt-1 block text-navy-500">{text}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Area: cities strung along a road */}
        <section className="py-20 sm:py-28">
          <div className="mx-auto max-w-6xl px-5 sm:px-8">
            <h2 className="text-4xl font-light tracking-[-0.03em] text-navy-950 sm:text-6xl">Cijela Bosna i Hercegovina</h2>
            <p className="mt-5 max-w-2xl text-xl leading-relaxed text-navy-600">
              Svaki prevoznik označi područje u kojem vozi. Tvoj zahtjev vide oni kojima je polazište ili odredište blizu.
            </p>
            <ul className="mt-10 flex flex-wrap items-center gap-3 text-2xl font-bold text-navy-900 sm:text-3xl">
              {CITIES.map((city, i) => (
                <li key={city} className="flex items-center gap-3">
                  {city}
                  {i < CITIES.length - 1 && <span className="h-0.5 w-6 bg-accent-500" aria-hidden />}
                </li>
              ))}
            </ul>
          </div>
        </section>

        {stats && (
          <section className="bg-surface py-16">
            <dl className="mx-auto grid max-w-6xl gap-10 px-5 sm:grid-cols-3 sm:px-8">
              {[
                { label: "prevoznika", value: stats.carriers },
                { label: "završenih poslova", value: stats.completed_jobs },
                { label: "gradova", value: stats.cities },
              ].map((item) => (
                <div key={item.label} className="flex flex-col-reverse">
                  <dt className="mt-1 text-navy-500">{item.label}</dt>
                  <dd className="text-6xl font-light text-navy-950">
                    {formatNumber(item.value)}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        )}

        {/* Why */}
        <section className="bg-surface py-20 sm:py-28">
          <div className="mx-auto max-w-6xl px-5 sm:px-8">
            <h2 className="text-4xl font-light tracking-[-0.03em] text-navy-950 sm:text-6xl">Zašto LogistiX</h2>
            <ul className="mt-12 grid gap-x-16 gap-y-12 md:grid-cols-2">
              {REASONS.map(({ icon: Icon, title, text }) => (
                <li key={title} className="flex gap-5">
                  <Icon className="mt-1 size-7 shrink-0 text-accent-ink" strokeWidth={1.75} aria-hidden />
                  <div>
                    <h3 className="text-xl font-bold text-navy-950">{title}</h3>
                    <p className="mt-2 max-w-md leading-relaxed text-navy-600">{text}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Carriers */}
        <section id="za-prevoznike" className="on-brand scroll-mt-6 bg-brand py-20 text-white sm:py-28">
          <div className="mx-auto grid max-w-6xl gap-10 px-5 sm:px-8 lg:grid-cols-[1.3fr_1fr] lg:items-end">
            <div>
              <h2 className="text-4xl font-light tracking-[-0.03em] sm:text-6xl">Ti voziš? Ture iz tvog kraja dolaze same.</h2>
              <p className="mt-6 max-w-xl text-xl leading-relaxed text-navy-200">
                Upiši vozila i područje. Vidiš samo zahtjeve koji ti odgovaraju i šalješ ponudu bez dopisivanja.
                {stats ? "" : " Budi među prvim prevoznicima na LogistiX-u."}
              </p>
            </div>
            <div className="lg:justify-self-end">
              <ButtonLink href="/registracija" className="h-14 px-8 text-base">
                Registruj se kao prevoznik
              </ButtonLink>
            </div>
          </div>
        </section>

        {/* FAQ: closed answers are white blocks, the open one is marked with the accent line */}
        <section id="pitanja" className="scroll-mt-6 py-20 sm:py-28">
          <div className="mx-auto max-w-3xl px-5 sm:px-8">
            <h2 className="text-4xl font-light tracking-[-0.03em] text-navy-950 sm:text-6xl">Česta pitanja</h2>
            <div className="mt-10 grid gap-2">
              {FAQ.map((item) => (
                <details key={item.q} className="group rounded-lg border border-transparent bg-surface px-5 py-4 open:border-accent-500">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-lg font-semibold text-navy-950 [&::-webkit-details-marker]:hidden">
                    {item.q}
                    <ChevronDown className="size-5 shrink-0 text-navy-400 transition-transform group-open:rotate-180" aria-hidden />
                  </summary>
                  <p className="mt-3 max-w-prose leading-relaxed text-navy-600">{item.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </>
  );
}
