import { useT } from "#i18n";
import { ChevronsDown } from "lucide-react";
import { GridLines } from "./GridLines";

// Trucks lined up at a warehouse dock (public/hero-trucks.webp)
const HERO_PHOTO = "/hero-trucks.webp";

const label = "font-mono text-[11px] tracking-wide text-white/60 uppercase";

/**
 * Full-screen hero: the photo under a graphite veil, a thin grid with crosses, the title at the bottom left
 * and one button that scrolls to the route form below.
 */
export function Hero({ target }: { target: string }) {
  const t = useT();
  return (
    <section className="on-brand relative isolate flex min-h-[100svh] flex-col overflow-hidden bg-brand text-white">
      <div aria-hidden className="absolute inset-0 -z-20 bg-cover bg-[65%_center] grayscale-[35%]" style={{ backgroundImage: `url(${HERO_PHOTO})` }} />
      <div aria-hidden className="absolute inset-0 -z-10 bg-linear-to-t from-brand via-brand/75 to-brand/35" />

      <GridLines />

      <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col justify-end px-5 pt-32 pb-12 sm:px-8 sm:pb-16">
        <p className={`${label} mb-6`}>[// {t("Prevoz i selidbe u BiH")}]</p>
        <h1 className="max-w-4xl text-[2.75rem] leading-[0.98] font-light tracking-[-0.04em] sm:text-7xl lg:text-[6.25rem]">
          {t("Prevoz po cijeloj BiH, od jednog kauča do cijele selidbe.")}
        </h1>

        <div className="mt-10 flex flex-wrap items-end justify-between gap-8">
          <a
            href={`#${target}`}
            className="group inline-flex items-stretch overflow-hidden rounded-full bg-accent-500 text-sm font-semibold text-white transition-colors hover:bg-accent-600"
          >
            <span className="px-5 py-3.5">{t("Pronađi prevoz")}</span>
            <span className="grid w-12 place-items-center bg-white text-brand" aria-hidden>
              <ChevronsDown className="size-4 transition-transform group-hover:translate-y-0.5" />
            </span>
          </a>
          <div className={`${label} hidden flex-col gap-1 text-right sm:flex`} aria-hidden>
            <span>[// {t("Odakle → dokle")}]</span>
            <span>[// {t("Ponude stižu od prevoznika")}]</span>
          </div>
        </div>
      </div>
    </section>
  );
}
