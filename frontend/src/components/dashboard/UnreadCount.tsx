import { useT } from "#i18n";

export function UnreadCount({ count }: { count: number }) {
  const t = useT();
  if (count <= 0) return null;
  return (
    <span className="grid h-[18px] min-w-[18px] place-items-center rounded-full bg-signal px-1 text-[11px] font-bold text-on-hot tabular-nums">
      {count > 9 ? "9+" : count}
      <span className="sr-only"> {t("nepročitanih")}</span>
    </span>
  );
}
