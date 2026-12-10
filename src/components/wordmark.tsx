/**
 * The wordmark: four stacked cells, which is what a strip is, and the name.
 *
 * Monochrome on purpose. A coloured glyph beside a product name is decoration,
 * and decoration is the thing this site does not do.
 */
export function Wordmark({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <span aria-hidden className="flex flex-col gap-[2px]">
        {[0, 1, 2, 3].map((i) => (
          <span key={i} className="block h-[2px] w-[9px] rounded-[1px] bg-ink" />
        ))}
      </span>
      <span className="text-[15px] font-semibold tracking-[-0.008em] text-ink">Booth</span>
    </span>
  );
}
