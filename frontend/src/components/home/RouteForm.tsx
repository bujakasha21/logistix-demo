// The hero's main element: a route from A to B. Sends to the new-request form with both cities filled in.
export function RouteForm() {
  const field =
    "w-full rounded-lg border border-transparent bg-brand/55 px-4 pt-7 pb-3 text-lg backdrop-blur-sm text-white placeholder:text-navy-400 focus:border-accent-500/60";
  const label = "pointer-events-none absolute top-2.5 left-4 text-xs font-medium text-navy-300";

  return (
    <form action="/dashboard/zahtjevi/novi" className="grid gap-3 md:grid-cols-[1fr_4.5rem_1fr_auto] md:items-center md:gap-0">
      <div className="relative">
        <label htmlFor="route-od" className={label}>
          Odakle
        </label>
        <input id="route-od" name="od" placeholder="Tuzla" autoComplete="off" className={field} />
      </div>

      {/* Road between the two cities: vertical on mobile, horizontal on desktop */}
      <div className="flex h-6 items-center justify-start pl-7 md:h-auto md:justify-center md:pl-0" aria-hidden>
        <span className="h-full w-0 border-l-2 border-dashed border-navy-500 md:h-0 md:w-full md:border-t-2 md:border-l-0" />
      </div>

      <div className="relative">
        <label htmlFor="route-do" className={label}>
          Dokle
        </label>
        <input id="route-do" name="do" placeholder="Sarajevo" autoComplete="off" className={field} />
      </div>

      <button
        type="submit"
        className="mt-2 h-[3.9rem] rounded-lg bg-accent-500 px-7 text-base font-bold whitespace-nowrap text-white transition-colors hover:bg-accent-600 md:mt-0 md:ml-3"
      >
        Traži prevoz
      </button>
    </form>
  );
}
