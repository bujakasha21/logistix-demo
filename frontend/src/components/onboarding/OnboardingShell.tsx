import type { ReactNode } from "react";
import { LangToggle } from "@/components/LangToggle";
import { Logo } from "@/components/ui";

export function OnboardingShell({ children }: { children: ReactNode }) {
  return (
    <main className="flex min-h-screen flex-col bg-surface px-5 pt-8 pb-12 sm:px-10">
      <div className="flex items-center justify-between">
        <Logo />
        <LangToggle />
      </div>
      <div className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center py-12">{children}</div>
    </main>
  );
}
