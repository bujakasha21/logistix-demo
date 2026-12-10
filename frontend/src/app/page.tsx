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
import { ButtonLink, Logo } from "@/components/ui";
import { HowItWorks } from "@/components/home/HowItWorks";
import { RouteForm } from "@/components/home/RouteForm";
import { SiteHeader } from "@/components/home/SiteHeader";
import { getSession } from "@/lib/session";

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

const CITIES = ["Sarajevo", "Banja Luka", "Tuzla", "Zenica", "Mostar", "Bijeljina", "Brčko", "Doboj", "Bihać", "Trebinje", "Prijedor", "Travnik", "Goražde", "Livno"];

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
        {/* Hero: the route form is the one bold element on the page */}
        <section className="bg-navy-900 pt-32 pb-16 text-white sm:pt-40 sm:pb-24">
          <div className="mx-auto max-w-6xl px-5 sm:px-8">
            <h1 className="max-w-4xl text-[2.4rem] leading-[1.02] font-extrabold sm:text-6xl lg:text-7xl">
              Prevoz po cijeloj BiH, od jednog kauča do cijele selidbe.
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-navy-200">
              Upiši odakle i dokle. Prevoznici iz tog kraja ti pošalju cijenu, a ti izabereš.
            </p>

            <div className="mt-12 max-w-4xl">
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
            <h2 className="text-3xl font-extrabold text-navy-950 sm:text-5xl">Kako radi</h2>
            <div className="mt-10">
              <HowItWorks />
            </div>
          </div>
        </section>

        {/* Categories */}
        <section className="bg-white py-20 sm:py-28">
          <div className="mx-auto max-w-6xl px-5 sm:px-8">
            <h2 className="text-3xl font-extrabold text-navy-950 sm:text-5xl">Šta prevozimo</h2>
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
            <h2 className="text-3xl font-extrabold text-navy-950 sm:text-5xl">Cijela Bosna i Hercegovina</h2>
            <p className="mt-4 max-w-2xl text-lg leading-relaxed text-navy-600">
              Svaki prevoznik označi područje u kojem vozi. Tvoj zahtjev vide oni kojima je polazište ili odredište blizu.
            </p>
            <ul className="mt-10 flex flex-wrap items-center gap-3 text-2xl font-bold text-navy-900 sm:text-3xl" style={{ fontStretch: "120%" }}>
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
          <section className="bg-white py-16">
            <dl className="mx-auto grid max-w-6xl gap-10 px-5 sm:grid-cols-3 sm:px-8">
              {[
                { label: "prevoznika", value: stats.carriers },
                { label: "završenih poslova", value: stats.completed_jobs },
                { label: "gradova", value: stats.cities },
              ].map((item) => (
                <div key={item.label} className="flex flex-col-reverse">
                  <dt className="mt-1 text-navy-500">{item.label}</dt>
                  <dd className="text-5xl font-extrabold text-navy-950" style={{ fontStretch: "120%" }}>
                    {item.value.toLocaleString("bs-BA")}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        )}

        {/* Why */}
        <section className="bg-white py-20 sm:py-28">
          <div className="mx-auto max-w-6xl px-5 sm:px-8">
            <h2 className="text-3xl font-extrabold text-navy-950 sm:text-5xl">Zašto LogistiX</h2>
            <ul className="mt-12 grid gap-x-16 gap-y-12 md:grid-cols-2">
              {REASONS.map(({ icon: Icon, title, text }) => (
                <li key={title} className="flex gap-5">
                  <Icon className="mt-1 size-7 shrink-0 text-accent-500" strokeWidth={1.75} aria-hidden />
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
        <section id="za-prevoznike" className="scroll-mt-6 bg-navy-900 py-20 text-white sm:py-28">
          <div className="mx-auto grid max-w-6xl gap-10 px-5 sm:px-8 lg:grid-cols-[1.3fr_1fr] lg:items-end">
            <div>
              <h2 className="text-3xl font-extrabold sm:text-5xl">Ti voziš? Ture iz tvog kraja dolaze same.</h2>
              <p className="mt-5 max-w-xl text-lg leading-relaxed text-navy-200">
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

        {/* FAQ: closed answers are white blocks, the open one is marked with the orange line */}
        <section id="pitanja" className="scroll-mt-6 py-20 sm:py-28">
          <div className="mx-auto max-w-3xl px-5 sm:px-8">
            <h2 className="text-3xl font-extrabold text-navy-950 sm:text-5xl">Česta pitanja</h2>
            <div className="mt-10 grid gap-2">
              {FAQ.map((item) => (
                <details key={item.q} className="group rounded-lg border border-transparent bg-white px-5 py-4 open:border-accent-500">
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

      <footer className="bg-navy-950 text-navy-300">
        <div className="mx-auto grid max-w-6xl gap-10 px-5 pt-14 pb-8 sm:grid-cols-[1.5fr_1fr_1fr] sm:px-8">
          <div>
            <Logo light />
            <p className="mt-4 max-w-xs text-sm leading-relaxed">Spajamo ljude kojima treba prevoz sa prevoznicima širom Bosne i Hercegovine.</p>
          </div>
          <nav aria-label="LogistiX">
            <p className="text-sm font-semibold text-white">LogistiX</p>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li><a href="#kako-radi" className="hover:text-white">Kako radi</a></li>
              <li><a href="#za-prevoznike" className="hover:text-white">Za prevoznike</a></li>
              <li><Link href="/prijava" className="hover:text-white">Prijava</Link></li>
              <li><Link href="/registracija" className="hover:text-white">Registracija</Link></li>
            </ul>
          </nav>
          <nav aria-label="Pravno">
            <p className="text-sm font-semibold text-white">Pravno</p>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li><Link href="/privatnost" className="hover:text-white">Politika privatnosti</Link></li>
              <li><Link href="/uslovi" className="hover:text-white">Uslovi korištenja</Link></li>
              <li><Link href="/brisanje-podataka" className="hover:text-white">Brisanje podataka</Link></li>
            </ul>
          </nav>
        </div>
        <p className="mx-auto max-w-6xl px-5 pb-8 text-xs text-navy-400 sm:px-8">© 2026 LogistiX</p>
      </footer>
    </>
  );
}
