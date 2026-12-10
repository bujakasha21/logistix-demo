import type { Metadata } from "next";
import Link from "next/link";
import { ButtonLink } from "@/components/ui";
import { PageHeader } from "@/components/dashboard/PageHeader";
import { requireProfile } from "@/lib/profile";
import { apiFetch } from "@/lib/session";
import type { TransportRequest } from "@/lib/requests";

export const metadata: Metadata = { title: "Pregled" };

function Card({ href, title, value, text }: { href: string; title: string; value: string; text: string }) {
  return (
    <Link href={href} className="rounded-lg border border-transparent bg-white p-5 hover:border-accent-500">
      <p className="text-sm font-medium text-navy-500">{title}</p>
      <p className="mt-2 text-4xl font-extrabold text-navy-950" style={{ fontStretch: "120%" }}>{value}</p>
      <p className="mt-1 text-sm text-navy-400">{text}</p>
    </Link>
  );
}

export default async function Page() {
  const { user, profile } = await requireProfile();
  const firstName = user.name.split(" ")[0];

  if (profile.role === "carrier") {
    return (
      <>
        <PageHeader title={`Zdravo, ${firstName}`} text="Ovdje vidiš nove ture i svoje poslove." />
        <div className="mb-6 flex flex-col gap-4 rounded-lg bg-navy-900 p-6 text-white sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-semibold">Završi postavke profila</p>
            <p className="mt-1 text-sm text-navy-200">
              Dodaj vozila i područje u kojem voziš, pa ćeš dobijati ture koje ti odgovaraju.
            </p>
          </div>
          <ButtonLink href="/dashboard/postavke" className="shrink-0">
            Nastavi postavke
          </ButtonLink>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <Card href="/dashboard/ture" title="Nove ture" value="0" text="u tvom području" />
          <Card href="/dashboard/ponude" title="Poslane ponude" value="0" text="čekaju odgovor" />
          <Card href="/dashboard/poslovi" title="Dogovoreni poslovi" value="0" text="u toku" />
        </div>
      </>
    );
  }

  const requests = await apiFetch<TransportRequest[]>("/requests/mine");
  const active = requests.filter((r) => ["open", "has_offers", "agreed"].includes(r.status)).length;

  return (
    <>
      <PageHeader
        title={`Zdravo, ${firstName}`}
        text="Objavi šta ti treba i prevoznici će ti poslati ponude."
        action={<ButtonLink href="/dashboard/zahtjevi/novi">+ Novi zahtjev</ButtonLink>}
      />
      <div className="grid gap-4 sm:grid-cols-3">
        <Card href="/dashboard/zahtjevi" title="Aktivni zahtjevi" value={String(active)} text="otvoreni ili dogovoreni" />
        <Card href="/dashboard/ponude" title="Nove ponude" value="0" text="čekaju tvoj odgovor" />
        <Card href="/dashboard/ocjene" title="Za ocijeniti" value="0" text="završeni poslovi" />
      </div>
    </>
  );
}
