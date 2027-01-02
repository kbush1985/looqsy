const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 });
const words = (n: number) => `Tried on ${n.toLocaleString('en-US')} ${n === 1 ? 'time' : 'times'}`;

// A hairstyle in a hand mirror: LOOQSY's "tried on" mark, used the way social apps use a heart.
function TriedOnIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className={className}>
      <circle cx="12" cy="9" r="7.2" />
      <path d="M12 16.5V22" />
      <path fill="currentColor" stroke="none" d="M12 4.6c-2.5 0-3.9 1.8-3.9 4.1v3.6h2v-2.6c1.4-.1 2.6-.7 3.3-1.7.3.7.5 1.2.5 1.7v2.6h2V8.7c0-2.3-1.4-4.1-3.9-4.1z" />
    </svg>
  );
}

// Icon and number over the corner of a look photo. The photo's wrapper needs `relative`.
// Nothing shows until someone has tried the look on.
export function TriedOnBadge({ count = 0 }: { count?: number }) {
  if (count === 0) return null;
  return (
    <span title={words(count)} className="absolute bottom-2 left-2 flex items-center gap-1 rounded-full bg-black/65 py-1 pl-1.5 pr-2.5 text-xs font-semibold text-white">
      <TriedOnIcon className="size-4.5" />
      <span aria-hidden="true">{compact.format(count)}</span>
      <span className="sr-only">{words(count)}</span>
    </span>
  );
}

// The same count in words, for the look's own page.
export function TriedOnLine({ count = 0 }: { count?: number }) {
  if (count === 0) return null;
  return <p className="flex items-center gap-1.5 text-sm font-medium text-violet-700"><TriedOnIcon className="size-5" />{words(count)}</p>;
}
