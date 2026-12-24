"use client";

import { Button, ButtonLink } from "@/components/ui";

/** A page or its data failed to load (often: the API or the database is not running) */
export default function Error({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center gap-6 px-5 py-24">
      <h1 className="text-3xl font-bold text-navy-950">Stranica se nije učitala</h1>
      <p className="text-navy-600">Server trenutno ne odgovara. Pokušaj ponovo za par sekundi.</p>
      {process.env.NODE_ENV === "development" && (
        <p className="rounded-lg border-l-2 border-signal bg-navy-50 px-4 py-3 text-sm text-navy-700">
          Lokalno: provjeri da rade baza i API. Iz korijena projekta pokreni <code className="font-semibold">npm run dev</code>, pa
          pogledaj greške sa oznakom [db] ili [api].
          {error.digest && <span className="mt-1 block text-xs text-navy-500">Oznaka greške: {error.digest}</span>}
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        <Button onClick={() => retry()}>Pokušaj ponovo</Button>
        <ButtonLink href="/" variant="quiet">
          Na početnu
        </ButtonLink>
      </div>
    </main>
  );
}
