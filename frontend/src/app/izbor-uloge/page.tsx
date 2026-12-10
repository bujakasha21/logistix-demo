import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Logo } from "@/components/ui";
import { getProfile } from "@/lib/profile";
import { getSession } from "@/lib/session";
import { RoleChoice } from "./RoleChoice";

export const metadata: Metadata = { title: "Izaberi ulogu" };

export default async function Page() {
  const session = await getSession();
  if (!session) redirect("/prijava?next=/izbor-uloge");
  if (await getProfile()) redirect("/dashboard");

  return (
    <main className="flex min-h-screen flex-col bg-navy-50 px-5 py-8">
      <Logo />
      <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center gap-8 py-10">
        <div>
          <h1 className="text-3xl font-bold text-navy-950">Zdravo, {session.user.name.split(" ")[0]}!</h1>
          <p className="mt-2 text-navy-500">Kako ćeš koristiti LogistiX? Ovo biraš samo jednom.</p>
        </div>
        <RoleChoice />
      </div>
    </main>
  );
}
