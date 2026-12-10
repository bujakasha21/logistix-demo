import { Logo } from "@/components/ui";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <aside className="hidden bg-navy-900 p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <Logo light />
        <div className="max-w-md">
          <p className="text-4xl leading-[1.05] font-extrabold" style={{ fontStretch: "120%" }}>
            Prevoz po cijeloj BiH, od jednog kauča do cijele selidbe.
          </p>
          <ul className="mt-8 space-y-4 text-navy-100">
            <li className="flex gap-3">
              <span className="mt-2.5 h-0.5 w-4 shrink-0 bg-accent-500" aria-hidden /> Objavi šta ti treba, a prevoznici ti šalju ponude.
            </li>
            <li className="flex gap-3">
              <span className="mt-2.5 h-0.5 w-4 shrink-0 bg-accent-500" aria-hidden /> Uporedi cijene i ocjene na jednom mjestu.
            </li>
            <li className="flex gap-3">
              <span className="mt-2.5 h-0.5 w-4 shrink-0 bg-accent-500" aria-hidden /> Ocjene ostavljaju samo oni koji su stvarno sarađivali.
            </li>
          </ul>
        </div>
        <p className="text-sm text-navy-300">Besplatno za korisnike i prevoznike.</p>
      </aside>
      <main className="flex flex-col px-5 py-8 sm:px-10">
        <div className="lg:hidden">
          <Logo />
        </div>
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-10">{children}</div>
      </main>
    </div>
  );
}
