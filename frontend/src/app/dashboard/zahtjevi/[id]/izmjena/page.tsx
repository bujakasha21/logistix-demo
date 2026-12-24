import { notFound, redirect } from "next/navigation";
import { PageHeader } from "@/components/dashboard/PageHeader";
import { getRequestDetail } from "@/lib/dashboard";
import { getT, pageTitle } from "@/lib/i18n/server";
import { requireRole } from "@/lib/profile";
import { RequestForm } from "../../novi/RequestForm";

export const generateMetadata = pageTitle("Izmjena zahtjeva");

export default async function Page({ params }: PageProps<"/dashboard/zahtjevi/[id]/izmjena">) {
  const { id } = await params;
  await requireRole("customer", `/dashboard/zahtjevi/${id}/izmjena`);
  const request = await getRequestDetail(Number(id));
  if (!request.is_mine) notFound();
  // Once a carrier has priced it, the request stays as it was
  if (request.status !== "open") redirect(`/dashboard/zahtjevi/${id}`);
  const t = await getT();
  const today = new Date().toISOString().slice(0, 10);

  return (
    <>
      <PageHeader title={t("Izmjena zahtjeva")} text={t("Možeš ga mijenjati dok ne stigne prva ponuda.")} />
      <RequestForm today={today} request={request} />
    </>
  );
}
