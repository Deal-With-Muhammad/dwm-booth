/** Small drawn things used all over the site. */

export function Star({ className = "", size = 20 }: { className?: string; size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} className={className} aria-hidden fill="currentColor">
      <path d="M12 1.6l2.9 6.6 7.2.6-5.4 4.7 1.6 7-6.3-3.8-6.3 3.8 1.6-7L1.9 8.8l7.2-.6z" />
    </svg>
  );
}

export function Sparkle({ className = "", size = 18 }: { className?: string; size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} className={className} aria-hidden fill="currentColor">
      <path d="M12 0c.6 5.6 6.4 11.4 12 12-5.6.6-11.4 6.4-12 12-.6-5.6-6.4-11.4-12-12C5.6 11.4 11.4 5.6 12 0z" />
    </svg>
  );
}

export function Wordmark({ className = "" }: { className?: string }) {
  return (
    <span className={`display inline-flex items-baseline gap-2 ${className}`}>
      <Star className="text-pink translate-y-[0.06em]" size={22} />
      <span>Booth</span>
    </span>
  );
}
