import { useT } from "#i18n";
import { Logo } from "@/components/ui";

export default function LegalLayout({ children }: LayoutProps<"/">) {
  const t = useT();
  return (
    <div className="min-h-screen bg-surface">
      <header className="on-brand bg-brand px-5 py-5 sm:px-8">
        <Logo light />
      </header>
      <main className="mx-auto max-w-3xl px-5 py-12 sm:px-8 [&_h1]:text-3xl [&_h1]:font-bold [&_h2]:mt-10 [&_h2]:text-xl [&_h2]:font-semibold [&_li]:ml-5 [&_li]:list-disc [&_p]:mt-4 [&_p]:leading-relaxed [&_p]:text-navy-700 [&_ul]:mt-4 [&_ul]:space-y-2 [&_ul]:text-navy-700">
        {t.lang === "en" && (
          <p className="!mt-0 mb-3 rounded-lg bg-accent-200 px-4 py-3 text-sm !text-navy-900">This page is available only in the local language.</p>
        )}
        <p className="!mt-0 mb-8 rounded-lg bg-accent-200 px-4 py-3 text-sm !text-navy-900">
          Nacrt: tekst treba dopuniti i provjeriti prije objave.
        </p>
        {children}
      </main>
    </div>
  );
}
