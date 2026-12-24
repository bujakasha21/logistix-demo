"use client";

import { usePathname } from "next/navigation";
import { useT } from "#i18n";
import { LangToggle } from "@/components/LangToggle";
import { Logo } from "@/components/ui";
import { msg } from "@/lib/i18n/core";

// Trucks lined up at a warehouse dock, the same photo as the home page hero
const PHOTO = "/hero-trucks.webp";

const TEXT = {
  prijava: { title: msg("Dobro došao nazad."), text: msg("Tvoje ture, ponude i poruke čekaju te na jednom mjestu.") },
  registracija: {
    title: msg("Prevoz po cijeloj BiH, od jednog kauča do cijele selidbe."),
    text: msg("Objavi šta treba prevesti i dobij cijene prevoznika, ili kao prevoznik nađi ture u svom krugu."),
  },
};

/**
 * Photo on one side, form on the other. Login: photo left, form right. Sign up: they slide and swap
 * places (the form switches mode without a page load, so the layout stays mounted and animates).
 */
export function AuthShell({ children }: { children: React.ReactNode }) {
  const t = useT();
  const signup = usePathname() === "/registracija";
  const slide = "transition-transform duration-700 ease-[cubic-bezier(0.65,0,0.35,1)] motion-reduce:transition-none";

  return (
    <div className="relative min-h-screen overflow-hidden bg-surface">
      <aside
        className={`on-brand fixed inset-y-0 left-0 z-10 isolate hidden w-1/2 flex-col justify-between overflow-hidden bg-deep p-12 text-white lg:flex ${slide} ${signup ? "translate-x-full" : "translate-x-0"}`}
      >
        <div aria-hidden className="absolute inset-0 -z-20 bg-cover bg-center grayscale-[30%]" style={{ backgroundImage: `url(${PHOTO})` }} />
        <div aria-hidden className="absolute inset-0 -z-10 bg-linear-to-t from-deep via-deep/80 to-deep/40" />

        <Logo light />

        {/* Both texts stacked; the one for the current mode fades in */}
        <div className="grid">
          {(["prijava", "registracija"] as const).map((key) => {
            const on = (key === "registracija") === signup;
            return (
              <div
                key={key}
                aria-hidden={!on}
                className={`col-start-1 row-start-1 flex max-w-md flex-col gap-4 transition-all duration-500 motion-reduce:transition-none ${on ? "translate-y-0 opacity-100 delay-300" : "translate-y-3 opacity-0"}`}
              >
                <p className="text-4xl leading-[1.08] font-bold">{t(TEXT[key].title)}</p>
                <p className="text-lg text-white/75">{t(TEXT[key].text)}</p>
              </div>
            );
          })}
        </div>

        <div className="flex flex-col gap-3">
          <span aria-hidden className="h-1 w-12 bg-hot" />
          <p className="text-xl font-semibold">{t("Spajamo one koji šalju sa onima koji voze.")}</p>
          <p className="text-sm text-white/60">{t("Besplatno za korisnike i prevoznike.")}</p>
        </div>
      </aside>

      <main className={`flex min-h-screen flex-col px-5 py-8 sm:px-10 lg:w-1/2 ${slide} ${signup ? "lg:translate-x-0" : "lg:translate-x-full"}`}>
        <div className="flex items-center justify-between lg:justify-end">
          <div className="lg:hidden">
            <Logo />
          </div>
          <LangToggle />
        </div>
        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-12">{children}</div>
      </main>
    </div>
  );
}
