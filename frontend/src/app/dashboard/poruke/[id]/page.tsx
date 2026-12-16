import type { Metadata } from "next";
import { Conversation } from "@/components/messages/Conversation";
import { ReportButton } from "@/components/reports/ReportButton";
import { getThread } from "@/lib/dashboard";
import { requireProfile } from "@/lib/profile";

export const metadata: Metadata = { title: "Razgovor" };

export default async function Page({ params }: PageProps<"/dashboard/poruke/[id]">) {
  const { id } = await params;
  await requireProfile(`/dashboard/poruke/${id}`);
  const thread = await getThread(Number(id));
  return (
    <div className="flex flex-col gap-8">
      <Conversation initial={thread} />
      <div className="mx-auto flex w-full max-w-3xl flex-col">
        <ReportButton target="offer" id={thread.offer.id} label={thread.as_customer ? "Prijavi prevoznika" : "Prijavi korisnika"} />
      </div>
    </div>
  );
}
