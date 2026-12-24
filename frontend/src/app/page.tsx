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
import { Hero } from "@/components/home/Hero";
import { HowItWorks } from "@/components/home/HowItWorks";
import { RouteForm } from "@/components/home/RouteForm";
import { GridLines } from "@/components/home/GridLines";
import { SiteHeader } from "@/components/home/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { getSession } from "@/lib/session";
import { BihMap } from "@/components/home/BihMap";
import { msg } from "@/lib/i18n/core";
import { getT } from "@/lib/i18n/server";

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
  { icon: Truck, label: msg("Selidbe"), text: msg("Stan, kuća ili kancelarija") },
  { icon: Sofa, label: msg("Namještaj"), text: msg("Jedan komad ili više njih") },
  { icon: Refrigerator, label: msg("Bijela tehnika"), text: msg("Frižider, veš mašina, šporet") },
  { icon: BrickWall, label: msg("Građevinski materijal"), text: msg("Blokovi, crijep, pijesak") },
  { icon: Car, label: msg("Vozila"), text: msg("Šlep i auto-prikolica") },
  { icon: Boxes, label: msg("Palete i roba"), text: msg("Za firme i radnje") },
  { icon: Trash2, label: msg("Odvoz otpada"), text: msg("Šut i stari namještaj") },
  { icon: Package, label: msg("Ostalo"), text: msg("Opiši šta ti treba") },
];


const REASONS = [
  { icon: HandCoins, title: msg("Besplatno"), text: msg("Objava zahtjeva i slanje ponuda ne koštaju ništa.") },
  { icon: Scale, title: msg("Ponude jedna pored druge"), text: msg("Cijena, termin i ocjena prevoznika na jednom ekranu, bez dopisivanja sa deset oglasa.") },
  { icon: Star, title: msg("Ocjene samo od stvarnih poslova"), text: msg("Ocijeniti se može tek poslije završenog posla, a ocjene se objave kad obje strane ocijene.") },
  { icon: BadgeCheck, title: msg("Kontakt tek kad se dogovorite"), text: msg("Tvoj broj telefona vidi samo prevoznik čiju ponudu prihvatiš.") },
];

const FAQ = [
  {
    q: msg("Koliko košta korištenje LogistiX-a?"),
    a: msg("Ništa. Objava zahtjeva je besplatna za korisnike, a slanje ponuda za prevoznike. Cijenu prevoza dogovaraš direktno sa prevoznikom kroz njegovu ponudu."),
  },
  {
    q: msg("Kako znam da je prevoznik pouzdan?"),
    a: msg("Na profilu vidiš ocjene onih koji su stvarno radili s njim, broj završenih poslova i oznaku „potvrđena firma“ ako je firma provjerena."),
  },
  {
    q: msg("Moram li se registrovati da objavim zahtjev?"),
    a: msg("Da, kratko. Nalog napraviš emailom, Google ili Facebook nalogom, da bi ti prevoznici mogli poslati ponude."),
  },
  {
    q: msg("U kojim gradovima radite?"),
    a: msg("U cijeloj Bosni i Hercegovini. Prevoznik bira područje u kojem vozi, a tvoj zahtjev vide prevoznici kojima je polazište ili odredište u tom području."),
  },
  {
    q: msg("Mogu li biti prevoznik ako nemam firmu?"),
    a: msg("Možeš. Prevoznik može biti fizičko lice ili firma. Firme mogu dobiti oznaku „potvrđena firma“ poslije provjere ID broja."),
  },
];

export default async function Home() {
  const t = await getT();
  const [session, stats] = await Promise.all([getSession(), getStats()]);

  return (
    <>
      <SiteHeader signedIn={Boolean(session)} />

      <main>
        <Hero target="ruta" />

        {/* Route: where from, where to; the hero button lands here */}
        <section id="ruta" className="scroll-mt-0 border-b border-navy-100 py-20 sm:py-28">
          <div className="mx-auto max-w-6xl px-5 sm:px-8">
            <h2 className="text-4xl font-light tracking-[-0.03em] text-navy-950 sm:text-6xl">{t("Odakle i dokle?")}</h2>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-navy-600">
              {t("Upiši dva mjesta. Prevoznici iz tog kraja ti pošalju cijenu, a ti izabereš.")}
            </p>
            <div className="mt-12">
              <RouteForm />
            </div>
            <p className="mt-10 text-navy-500">
              {t("Voziš kombi ili kamion?")}{" "}
              <Link href="/registracija" className="font-semibold text-navy-950 underline decoration-accent-500 decoration-2 underline-offset-4">
                {t("Registruj se kao prevoznik")}
              </Link>
            </p>
          </div>
        </section>

        {/* How it works */}
        <section id="kako-radi" className="scroll-mt-6 py-20 sm:py-28">
          <div className="mx-auto max-w-6xl px-5 sm:px-8">
            <HowItWorks />
          </div>
        </section>

        {/* Categories */}
        <section className="bg-surface py-20 sm:py-28">
          <div className="mx-auto max-w-6xl px-5 sm:px-8">
            <h2 className="text-4xl font-light tracking-[-0.03em] text-navy-950 sm:text-6xl">{t("Šta prevozimo")}</h2>
            <ul className="mt-12 grid grid-cols-2 gap-x-6 gap-y-10 lg:grid-cols-4">
              {CATEGORIES.map(({ icon: Icon, label, text }) => (
                <li key={label}>
                  <Link href="/dashboard/zahtjevi/novi" className="group -m-2 flex flex-col gap-3 rounded-lg p-2">
                    <Icon className="size-8 text-navy-900" strokeWidth={1.5} aria-hidden />
                    <span>
                      <span className="block text-lg font-bold text-navy-950 decoration-accent-500 decoration-2 underline-offset-4 group-hover:underline">
                        {t(label)}
                      </span>
                      <span className="mt-1 block text-navy-500">{t(text)}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Area: BiH with its cities and the lines between them */}
        <section className="overflow-hidden py-20 sm:py-28">
          <div className="mx-auto grid grid-cols-[minmax(0,1fr)] max-w-6xl items-center gap-12 px-5 sm:px-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:gap-16">
            <div className="flex flex-col gap-5">
              <h2 className="text-4xl font-light tracking-[-0.03em] text-navy-950 sm:text-6xl">{t("Cijela Bosna i Hercegovina")}</h2>
              <p className="max-w-md text-base font-medium leading-relaxed text-navy-800">
                {t(
                  "Od Banje Luke, Prijedora, Doboja, Bijeljine i Trebinja do Sarajeva, Tuzle, Zenice, Mostara i Bihaća: prevoz naručuješ i nudiš svugdje, u Republici Srpskoj, Federaciji BiH i Brčko distriktu.",
                )}
              </p>
            </div>
            <BihMap className="w-full max-w-2xl justify-self-center" />
          </div>
        </section>

        {stats && (
          <section className="bg-surface py-16">
            <dl className="mx-auto grid max-w-6xl gap-10 px-5 sm:grid-cols-3 sm:px-8">
              {[
                { label: msg("prevoznika"), value: stats.carriers },
                { label: msg("završenih poslova"), value: stats.completed_jobs },
                { label: msg("gradova"), value: stats.cities },
              ].map((item) => (
                <div key={item.label} className="flex flex-col-reverse">
                  <dt className="mt-1 text-navy-500">{t(item.label)}</dt>
                  <dd className="text-6xl font-light text-navy-950">
                    {t.number(item.value)}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        )}

        {/* Why */}
        <section className="bg-surface py-20 sm:py-28">
          <div className="mx-auto max-w-6xl px-5 sm:px-8">
            <h2 className="text-4xl font-light tracking-[-0.03em] text-navy-950 sm:text-6xl">{t("Zašto LogistiX")}</h2>
            <ul className="mt-12 grid gap-x-16 gap-y-12 md:grid-cols-2">
              {REASONS.map(({ icon: Icon, title, text }) => (
                <li key={title} className="flex gap-5">
                  <Icon className="mt-1 size-7 shrink-0 text-accent-ink" strokeWidth={1.75} aria-hidden />
                  <div>
                    <h3 className="text-xl font-bold text-navy-950">{t(title)}</h3>
                    <p className="mt-2 max-w-md leading-relaxed text-navy-600">{t(text)}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Carriers */}
        <section id="za-prevoznike" className="on-brand relative isolate scroll-mt-6 bg-brand py-20 text-white sm:py-28">
          <GridLines row="top-10" />
          <div className="mx-auto grid grid-cols-[minmax(0,1fr)] max-w-6xl gap-10 px-5 sm:px-8 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] lg:items-end">
            <div>
              <h2 className="text-4xl font-light tracking-[-0.03em] sm:text-6xl">{t("Ti voziš? Ture iz tvog kraja dolaze same.")}</h2>
              <p className="mt-6 max-w-xl text-xl leading-relaxed text-navy-200">
                {t("Upiši vozila i područje. Vidiš samo zahtjeve koji ti odgovaraju i šalješ ponudu bez dopisivanja.")}
                {stats ? "" : ` ${t("Budi među prvim prevoznicima na LogistiX-u.")}`}
              </p>
            </div>
            <div className="lg:justify-self-end">
              <ButtonLink href="/registracija" className="h-14 px-8 text-base">
                {t("Registruj se kao prevoznik")}
              </ButtonLink>
            </div>
          </div>
        </section>

        {/* FAQ: closed answers are white blocks, the open one is marked with the accent line */}
        <section id="pitanja" className="scroll-mt-6 py-20 sm:py-28">
          <div className="mx-auto max-w-3xl px-5 sm:px-8">
            <h2 className="text-4xl font-light tracking-[-0.03em] text-navy-950 sm:text-6xl">{t("Česta pitanja")}</h2>
            <div className="mt-10 grid gap-2">
              {FAQ.map((item) => (
                <details key={item.q} className="group rounded-lg border border-transparent bg-surface px-5 py-4 open:border-accent-500">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-lg font-semibold text-navy-950 [&::-webkit-details-marker]:hidden">
                    {t(item.q)}
                    <ChevronDown className="size-5 shrink-0 text-navy-400 transition-transform group-open:rotate-180" aria-hidden />
                  </summary>
                  <p className="mt-3 max-w-prose leading-relaxed text-navy-600">{t(item.a)}</p>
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
