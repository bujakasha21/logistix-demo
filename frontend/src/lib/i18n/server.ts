import { cache, use } from "react";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import { LANG_COOKIE, makeT, toLang } from "./core";
import { ENGLISH } from "./en";

/** For async components, server actions and route handlers */
export const getT = cache(async () => {
  const lang = toLang((await cookies()).get(LANG_COOKIE)?.value);
  return makeT(lang, lang === "en" ? ENGLISH : null);
});

/** The same name as in client.tsx: `#i18n` picks this file for server components (see "imports" in package.json) */
export const useT = () => use(getT());

/** export const generateMetadata = pageTitle("Ture") */
export const pageTitle = (title: string) => async (): Promise<Metadata> => ({ title: (await getT())(title) });
