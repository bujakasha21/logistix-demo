import { useT } from "#i18n";

// A route from A to B. Sends to the new-request form with both cities filled in.
export function RouteForm() {
  const t = useT();
  const field =
    "w-full border-b border-navy-200 bg-transparent pt-1 pb-3 text-2xl font-medium text-navy-950 placeholder:font-light placeholder:text-navy-300 focus:border-accent-500 sm:text-3xl";
  const label = "text-sm font-medium text-navy-500";

  return (
    <form action="/dashboard/zahtjevi/novi" className="grid gap-6 md:grid-cols-[1fr_4rem_1fr_auto] md:items-end md:gap-0">
      <div className="flex flex-col gap-2">
        <label htmlFor="route-od" className={label}>
          {t("Odakle")}
        </label>
        <input id="route-od" name="od" placeholder={t("Tuzla")} autoComplete="off" className={field} />
      </div>

      {/* Road between the two cities: vertical on mobile, horizontal on desktop */}
      <div className="hidden h-full items-end justify-center pb-6 md:flex" aria-hidden>
        <span className="w-10 border-t-2 border-dashed border-navy-300" />
      </div>

      <div className="flex flex-col gap-2">
        <label htmlFor="route-do" className={label}>
          {t("Dokle")}
        </label>
        <input id="route-do" name="do" placeholder={t("Sarajevo")} autoComplete="off" className={field} />
      </div>

      <button
        type="submit"
        className="rounded-full h-14 bg-accent-500 px-8 text-base font-semibold whitespace-nowrap text-white transition-colors hover:bg-accent-600 md:ml-8"
      >
        {t("Traži prevoz")}
      </button>
    </form>
  );
}
