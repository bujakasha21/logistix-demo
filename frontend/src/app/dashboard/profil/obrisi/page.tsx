import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ButtonLink } from "@/components/ui";
import { requireProfile } from "@/lib/profile";
import { ConfirmDelete } from "./ConfirmDelete";

export const metadata: Metadata = { title: "Brisanje naloga" };

/** Where the link from the mail leads. Opening it deletes nothing (mail programs open links too); the button does. */
export default async function Page({ searchParams }: PageProps<"/dashboard/profil/obrisi">) {
  const { token } = await searchParams;
  const { user, profile } = await requireProfile();
  // The admin account cannot be deleted from the app
  if (profile.is_admin) redirect("/dashboard/profil");
  return (
    <div className="card flex max-w-2xl flex-col gap-6 p-6 sm:p-8">
      <div>
        <h1 className="text-2xl font-bold text-navy-950">Obriši nalog {user.email}</h1>
        <p className="mt-2 text-navy-600">Ovo se ne može vratiti.</p>
      </div>
      <ul className="flex list-disc flex-col gap-2 pl-5 text-navy-700">
        <li>Brišu se profil, slike, vozila, zahtjevi, ponude, obavještenja i poruke koje si napisao/la.</li>
        <li>Završeni poslovi i ocjene ostaju drugoj strani, ali bez tvog imena, kontakta, opisa i komentara.</li>
      </ul>
      {typeof token === "string" ? <ConfirmDelete token={token} /> : <p className="text-navy-700">Link nije potpun. Zatraži novi na profilu.</p>}
      <ButtonLink href="/dashboard/profil" variant="quiet" className="self-start">
        Odustani
      </ButtonLink>
    </div>
  );
}
