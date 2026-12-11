import { Logo } from "@/components/ui";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[1fr_1.1fr]">
      <aside className="on-brand hidden bg-brand p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <Logo light />
        <p className="max-w-md text-4xl leading-[1.05] font-bold">Prevoz po cijeloj BiH, od jednog kauča do cijele selidbe.</p>
        <p className="text-sm text-navy-300">Besplatno za korisnike i prevoznike.</p>
      </aside>
      <main className="flex flex-col bg-surface px-5 py-8 sm:px-10">
        <div className="lg:hidden">
          <Logo />
        </div>
        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-12">{children}</div>
      </main>
    </div>
  );
}
