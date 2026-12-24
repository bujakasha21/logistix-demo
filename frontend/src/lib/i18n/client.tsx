"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import { makeT, type Dictionary, type Lang } from "./core";

const Context = createContext(makeT("sr", null));

/** In the root layout. The dictionary comes along only for English, so nobody else downloads it */
export function LangProvider({ lang, english, children }: { lang: Lang; english: Dictionary | null; children: ReactNode }) {
  const t = useMemo(() => makeT(lang, english), [lang, english]);
  return <Context value={t}>{children}</Context>;
}

export const useT = () => useContext(Context);
