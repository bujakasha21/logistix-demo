import type { Metadata } from "next";
import { Conversation } from "@/components/messages/Conversation";
import { getThread } from "@/lib/dashboard";
import { requireProfile } from "@/lib/profile";

export const metadata: Metadata = { title: "Razgovor" };

export default async function Page({ params }: PageProps<"/dashboard/poruke/[id]">) {
  const { id } = await params;
  await requireProfile(`/dashboard/poruke/${id}`);
  const thread = await getThread(Number(id));
  return <Conversation initial={thread} />;
}
