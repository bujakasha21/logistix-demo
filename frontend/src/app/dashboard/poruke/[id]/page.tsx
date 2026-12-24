import { Conversation } from "@/components/messages/Conversation";
import { getThread } from "@/lib/dashboard";
import { pageTitle } from "@/lib/i18n/server";
import { requireProfile } from "@/lib/profile";

export const generateMetadata = pageTitle("Razgovor");

export default async function Page({ params }: PageProps<"/dashboard/poruke/[id]">) {
  const { id } = await params;
  await requireProfile(`/dashboard/poruke/${id}`);
  const thread = await getThread(Number(id));
  return <Conversation initial={thread} />;
}
