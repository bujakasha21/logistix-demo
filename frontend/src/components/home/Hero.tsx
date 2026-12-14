import { ChevronsDown } from "lucide-react";

// Trucks lined up at a warehouse dock (public/hero-trucks.webp)
const HERO_PHOTO = "/hero-trucks.webp";

/** A "+" where two grid lines cross */
function Cross({ className }: { className: string }) {
  return (
    <span aria-hidden className={`absolute size-3 -translate-x-1/2 -translate-y-1/2 ${className}`}>
      <span className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-white/50" />
      <span className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-white/50" />
    </span>
  );
}

const label = "font-mono text-[11px] tracking-wide text-white/60 uppercase";

/**
 * Full-screen hero: the photo under a graphite veil, a thin grid with crosses, the title at the bottom left
 * and one button that scrolls to the route form below.
 */
export function Hero({ target }: { target: string }) {
  return (
    <section className="on-brand relative isolate flex min-h-[100svh] flex-col overflow-hidden bg-brand text-white">
      <div aria-hidden className="absolute inset-0 -z-20 bg-cover bg-[65%_center] grayscale-[35%]" style={{ backgroundImage: `url(${HERO_PHOTO})` }} />
      <div aria-hidden className="absolute inset-0 -z-10 bg-linear-to-t from-brand via-brand/75 to-brand/35" />

      {/* Grid: two vertical lines, one horizontal above the title, a large circle behind it all */}
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
        <span className="absolute inset-y-0 left-[8%] w-px bg-white/10" />
        <span className="absolute inset-y-0 right-[8%] w-px bg-white/10" />
        <span className="absolute inset-x-0 top-[62%] h-px bg-white/10" />
        <span className="absolute top-1/2 left-1/2 aspect-square w-[min(110vw,68rem)] -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/10" />
        <Cross className="top-[62%] left-[8%]" />
        <Cross className="top-[62%] right-[8%] translate-x-1/2" />
      </div>

      <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col justify-end px-5 pt-32 pb-12 sm:px-8 sm:pb-16">
        <p className={`${label} mb-6`}>[// Prevoz i selidbe u BiH]</p>
        <h1 className="max-w-4xl text-[2.75rem] leading-[0.98] font-light tracking-[-0.04em] sm:text-7xl lg:text-[6.25rem]">
          Prevoz po cijeloj BiH, od jednog kauča do cijele selidbe.
        </h1>

        <div className="mt-10 flex flex-wrap items-end justify-between gap-8">
          <a
            href={`#${target}`}
            className="group inline-flex items-stretch bg-accent-500 text-sm font-semibold text-white transition-colors hover:bg-accent-600"
          >
            <span className="px-5 py-3.5">Pronađi prevoz</span>
            <span className="grid w-12 place-items-center bg-white text-brand" aria-hidden>
              <ChevronsDown className="size-4 transition-transform group-hover:translate-y-0.5" />
            </span>
          </a>
          <div className={`${label} hidden flex-col gap-1 text-right sm:flex`} aria-hidden>
            <span>[// Odakle → dokle]</span>
            <span>[// Ponude stižu od prevoznika]</span>
          </div>
        </div>
      </div>
    </section>
  );
}
