/** The name, beside a strip of four. */
export function Wordmark() {
  return (
    <span className="inline-flex items-center gap-2.5">
      <svg width="13" height="30" viewBox="0 0 13 30" aria-hidden>
        <rect width="13" height="30" rx="1.5" fill="#d3262e" />
        {[0, 1, 2, 3].map((i) => <rect key={i} x="2.500" y={2.5 + i * 6.300} width="8" height="4.900" fill="#fff" />)}
      </svg>
      <span className="text-[22px] font-extrabold tracking-[-0.03em]">Booth</span>
    </span>
  );
}
