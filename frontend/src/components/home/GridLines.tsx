/** A "+" where two grid lines cross; `className` places its middle */
function Cross({ className }: { className: string }) {
  return (
    <span className={`absolute size-3 -translate-x-1/2 -translate-y-1/2 ${className}`}>
      <span className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-white/50" />
      <span className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-white/50" />
    </span>
  );
}

/**
 * The thin grid behind the dark blocks of the home page: two vertical lines, a horizontal one, crosses and a big circle.
 * The parent needs `relative isolate`. With `drawn` the lines grow into place when it turns true (the phone menu).
 */
export function GridLines({ row = "top-[62%]", drawn = true }: { row?: string; drawn?: boolean }) {
  const grow = `transition-transform duration-700 ease-out motion-reduce:transition-none ${drawn ? "delay-200" : ""}`;
  const fade = `transition-opacity duration-500 motion-reduce:transition-none ${drawn ? "opacity-100 delay-700" : "opacity-0"}`;
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      <span className={`absolute inset-y-0 left-[8%] w-px origin-top bg-white/10 ${grow} ${drawn ? "" : "scale-y-0"}`} />
      <span className={`absolute inset-y-0 right-[8%] w-px origin-bottom bg-white/10 ${grow} ${drawn ? "" : "scale-y-0"}`} />
      <span className={`absolute inset-x-0 h-px origin-left bg-white/10 ${row} ${grow} ${drawn ? "" : "scale-x-0"}`} />
      <span className={`absolute top-1/2 left-1/2 aspect-square w-[min(110vw,68rem)] -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/10 ${fade}`} />
      <span className={`absolute inset-0 ${fade}`}>
        <Cross className={`${row} left-[8%]`} />
        <Cross className={`${row} left-[92%]`} />
      </span>
    </div>
  );
}
