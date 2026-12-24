import Link from "next/link";
import { MessagesSquare } from "lucide-react";
import { EmptyState, PageHeader } from "@/components/dashboard/PageHeader";
import { OfferBadge, Route } from "@/components/offers/parts";
import { getConversations } from "@/lib/dashboard";
import { getT, pageTitle } from "@/lib/i18n/server";
import { messageTime, preview } from "@/lib/messages";
import { requireProfile } from "@/lib/profile";

export const generateMetadata = pageTitle("Poruke");

export default async function Page() {
  const t = await getT();
  const { profile } = await requireProfile("/dashboard/poruke");
  const conversations = await getConversations();

  return (
    <>
      <PageHeader title={t("Poruke")} text={t("Razgovor počinje ponudom. Dogovor važi kad obje strane potvrde cijenu i datum.")} />
      {conversations.length === 0 ? (
        <EmptyState
          icon={MessagesSquare}
          title={t("Još nema razgovora")}
          text={t(
            profile.role === "carrier"
              ? "Kad pošalješ ponudu na turu, ovdje razgovaraš sa korisnikom i dogovarate cijenu i datum."
              : "Kad prevoznik pošalje ponudu na tvoj zahtjev, ovdje razgovarate i dogovarate cijenu i datum.",
          )}
          action={profile.role === "carrier" ? { href: "/dashboard/ture", label: t("Pronađi ture") } : undefined}
        />
      ) : (
        <ul className="card flex flex-col divide-y divide-navy-100 p-2 sm:p-3">
          {conversations.map(({ offer, other_name, last_message, unread }) => (
            <li key={offer.id} className={`relative border-b border-navy-100 ${offer.status === "rejected" || offer.status === "withdrawn" ? "opacity-60" : ""}`}>
              <Link href={`/dashboard/poruke/${offer.id}`} className="absolute inset-0" aria-label={t("Razgovor sa {name}", { name: other_name })} />
              <div className="flex items-start gap-4 rounded-xl px-3 py-4 hover:bg-navy-50">
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span className={`text-navy-950 ${unread ? "font-bold" : "font-semibold"}`}>{other_name}</span>
                    <Route request={offer.request} className="text-sm text-navy-500" />
                  </p>
                  {last_message && (
                    <p className={`mt-1 truncate text-sm ${unread ? "font-medium text-navy-950" : "text-navy-500"}`}>
                      {last_message.mine && last_message.kind === "text" && `${t("Ti:")} `}
                      {preview(t, last_message)}
                    </p>
                  )}
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1.5">
                  <span className="text-xs text-navy-400 tabular-nums">{last_message && messageTime(t, last_message.created_at)}</span>
                  <span className="flex items-center gap-2">
                    {unread > 0 && (
                      <span className="grid h-5 min-w-5 place-items-center rounded-full bg-signal px-1.5 text-xs font-bold text-on-hot tabular-nums">{unread}</span>
                    )}
                    {offer.status === "pending" ? (
                      <span className="text-sm font-semibold text-navy-950 tabular-nums">{t.km(offer.price_km)}</span>
                    ) : (
                      <OfferBadge status={offer.status} />
                    )}
                  </span>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
