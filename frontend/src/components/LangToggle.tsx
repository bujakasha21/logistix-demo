"use client";

import { Globe } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { useT } from "#i18n";
import { LANG_COOKIE } from "@/lib/i18n/core";

/** Switches between our language and English. Only a globe, so nobody has to agree on a name for ours; the cookie is read by the server on every request */
export function LangToggle({ onDark = false }: { onDark?: boolean }) {
  const t = useT();
  const router = useRouter();
  const [pending, start] = useTransition();
  const next = t.lang === "en" ? "sr" : "en";
  // Always in the language it leads to
  const label = next === "en" ? "Switch to English" : "Isključi engleski";
  return (
    <button
      type="button"
      lang={next}
      disabled={pending}
      onClick={() => {
        document.cookie = `${LANG_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`;
        start(() => router.refresh());
      }}
      aria-label={label}
      title={label}
      className={`grid size-10 place-items-center transition-colors disabled:opacity-50 ${
        onDark ? "text-navy-200 hover:text-[#6aa8ff]" : "text-navy-500 hover:text-icon-hover"
      }`}
    >
      <Globe className="size-[18px]" strokeWidth={1.75} aria-hidden />
    </button>
  );
}
