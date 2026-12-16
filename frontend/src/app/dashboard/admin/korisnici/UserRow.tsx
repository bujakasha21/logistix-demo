"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { BadgeCheck, Ban, ShieldCheck } from "lucide-react";
import { Avatar } from "@/components/dashboard/Avatar";
import { Badge } from "@/components/offers/parts";
import { Alert, Button, inputClass } from "@/components/ui";
import type { AdminUser } from "@/lib/admin";
import { formatDate } from "@/lib/requests";
import { blockUser, unblockUser, verifyCarrier } from "../actions";

/** One account: who it is, what it did, and the admin's actions on it */
export function UserRow({ user, self }: { user: AdminUser; self: boolean }) {
  const [blocking, setBlocking] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const c = user.carrier;
  const name = c?.display_name || user.name || "Bez imena";

  const act = (action: () => Promise<{ error?: string }>, after?: () => void) =>
    start(async () => {
      const result = await action();
      setError(result.error ?? "");
      if (!result.error) after?.();
    });

  return (
    <li className={`flex flex-col gap-3 px-4 py-4 sm:px-5 ${user.blocked_at ? "bg-red-50/60 dark:bg-red-950/30" : ""}`}>
      <div className="flex flex-wrap items-start gap-4">
        <Avatar name={name} image={null} size={40} />
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-2 font-semibold text-navy-950">
            {user.role === "carrier" && c && c.setup_step >= 4 && !user.blocked_at ? (
              <Link href={`/dashboard/prevoznik/${encodeURIComponent(user.user_id)}`} className="hover:underline">
                {name}
              </Link>
            ) : (
              name
            )}
            {c?.company_verified && <BadgeCheck className="size-4 text-accent-ink" aria-label="Potvrđena firma" />}
            <Badge className={user.role === "carrier" ? "bg-accent-50 text-accent-ink" : "bg-navy-50 text-navy-700"}>
              {user.role === "carrier" ? "Prevoznik" : "Korisnik"}
            </Badge>
            {user.is_admin && (
              <Badge className="bg-hot-50 text-hot-ink">
                <ShieldCheck className="mr-1 size-3" aria-hidden />
                Admin
              </Badge>
            )}
            {user.blocked_at && <Badge className="bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300">Blokiran</Badge>}
          </p>
          <p className="truncate text-sm text-navy-500">
            {user.email}
            {c?.display_name && user.name && c.display_name !== user.name ? `, ${user.name}` : ""}
          </p>
          <p className="mt-1 text-xs text-navy-400">
            Od {formatDate(user.created_at)}, {user.requests} zahtjeva, {user.offers} ponuda
            {c?.base_city ? `, baza ${c.base_city}` : ""}
            {c && c.setup_step < 4 ? ", profil prevoznika nije završen" : ""}
          </p>
          {user.blocked_at && (
            <p className="mt-1 text-sm text-red-700 dark:text-red-300">
              Blokiran {formatDate(user.blocked_at)}: {user.blocked_reason}
            </p>
          )}
        </div>

        {c?.type === "company" && (
          <div className="flex flex-col items-start gap-1 text-sm sm:items-end">
            <span className="text-navy-500">
              JIB: <span className="font-semibold text-navy-950 tabular-nums">{c.company_id_number || "nije upisan"}</span>
            </span>
            {c.company_id_number && (
              <button
                type="button"
                disabled={pending}
                onClick={() => act(() => verifyCarrier(user.user_id, !c.company_verified))}
                className="font-medium text-accent-ink hover:underline disabled:opacity-50"
              >
                {c.company_verified ? "Poništi potvrdu" : "Potvrdi firmu"}
              </button>
            )}
          </div>
        )}

        {!user.is_admin && !self && (
          <div className="flex items-center">
            {user.blocked_at ? (
              <Button variant="quiet" loading={pending} onClick={() => act(() => unblockUser(user.user_id))} className="h-9 px-3">
                Odblokiraj
              </Button>
            ) : (
              !blocking && (
                <button type="button" onClick={() => setBlocking(true)} className="flex items-center gap-1.5 text-sm font-medium text-red-600 hover:underline">
                  <Ban className="size-4" aria-hidden />
                  Blokiraj
                </button>
              )
            )}
          </div>
        )}
      </div>

      {blocking && !user.blocked_at && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            act(() => blockUser(user.user_id, reason), () => setBlocking(false));
          }}
          className="flex flex-col gap-3 border border-red-200 bg-card p-4 sm:ml-14"
        >
          <label className="flex flex-col gap-1 text-sm text-navy-700">
            Razlog (vidi ga samo administracija)
            <input autoFocus value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} required minLength={2} className={inputClass} placeholder="npr. lažni oglasi" />
          </label>
          <p className="text-xs text-navy-500">
            Nalog se zaključava. Otvoreni zahtjevi se otkazuju (prevoznici dobiju obavještenje), ponude na čekanju se povlače. Odblokiranje ih ne vraća.
          </p>
          <div className="flex gap-3">
            <button type="submit" disabled={pending} className="bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60">
              Blokiraj nalog
            </button>
            <Button type="button" variant="quiet" onClick={() => setBlocking(false)} className="h-9 px-3">
              Odustani
            </Button>
          </div>
        </form>
      )}
      {error && <Alert>{error}</Alert>}
    </li>
  );
}
