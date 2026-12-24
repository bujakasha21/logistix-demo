import { useT } from "#i18n";
import { Logo } from "@/components/ui";

/** Shown while the app opens for the first time: the logo over a line that fills. CSS only, so it moves before any JavaScript arrives. */
export function LoadingScreen() {
  const t = useT();
  return (
    <div role="status" aria-label={t("Učitavanje")} className="grid min-h-screen place-items-center bg-deep">
      <div className="flex w-56 flex-col items-center gap-6 [&_a]:text-3xl">
        <Logo light />
        <div className="h-[3px] w-full bg-white/15">
          <div className="loading-fill h-full bg-hot" />
        </div>
      </div>
    </div>
  );
}
