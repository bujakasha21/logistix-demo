import type { Metadata } from "next";
import { PageHeader } from "@/components/dashboard/PageHeader";
import { requireRole } from "@/lib/profile";

export const metadata: Metadata = { title: "Postavke profila" };

const STEPS = [
  { title: "Ko si", text: "Fizičko lice ili firma, naziv, telefon i grad." },
  { title: "Vozila", text: "Tip vozila, nosivost, zapremina, dimenzije i rampa." },
  { title: "Područje", text: "Grad i radijus na mapi u kojem primaš ture." },
  { title: "Usluge", text: "Selidbe, utovar i istovar, montaža, pakovanje, odvoz otpada." },
];

export default async function Page() {
  await requireRole("carrier", "/dashboard/postavke");

  return (
    <>
      <PageHeader
        title="Postavke profila"
        text="Četiri kratka koraka. Svaki se snima odmah, pa možeš stati i nastaviti kasnije."
      />
      {/* The wizard comes next, once the /me/carrier-profile and /me/vehicles routes exist */}
      <ol className="grid gap-3">
        {STEPS.map((step, i) => (
          <li key={step.title} className="flex items-start gap-4 rounded-lg bg-white p-5">
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-navy-900 text-sm font-bold text-white">
              {i + 1}
            </span>
            <div>
              <p className="font-semibold text-navy-950">{step.title}</p>
              <p className="text-sm text-navy-500">{step.text}</p>
            </div>
            <span className="ml-auto shrink-0 rounded-full bg-navy-100/70 px-3 py-1 text-xs font-medium text-navy-600">
              Uskoro
            </span>
          </li>
        ))}
      </ol>
    </>
  );
}
