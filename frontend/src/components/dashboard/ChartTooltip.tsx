/** The box beside the pointer in every chart: a title, then a color mark, a name and the value per row */
export function ChartTooltip({ title, rows, className = "", style }: { title: string; rows: { label: string; value: string; marked?: boolean }[]; className?: string; style?: React.CSSProperties }) {
  return (
    <div role="tooltip" style={style} className={`pointer-events-none absolute z-10 grid w-max min-w-40 gap-1.5 rounded-lg shadow-card border border-navy-100 bg-card px-3 py-2.5 text-left text-xs ${className}`}>
      <p className="font-semibold text-navy-950 first-letter:uppercase">{title}</p>
      {rows.map((row) => (
        <p key={row.label} className="flex items-center gap-2 text-navy-500">
          <span className={`size-2.5 shrink-0 rounded-[2px] ${row.marked ? "bg-accent-500" : "bg-navy-200"}`} aria-hidden />
          {row.label}
          <span className="ml-auto pl-4 font-semibold text-navy-950 tabular-nums">{row.value}</span>
        </p>
      ))}
    </div>
  );
}
