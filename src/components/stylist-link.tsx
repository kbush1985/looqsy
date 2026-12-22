import Link from 'next/link';

// A stylist's name, linked to their page unless that page is hidden (rejected, or the stylist left).
export function StylistLink({ p, className }: { p: { slug: string; displayName: string; verification: string }; className?: string }) {
  return p.verification === 'rejected' ? <>{p.displayName}</> : <Link href={`/s/${p.slug}`} className={className}>{p.displayName}</Link>;
}
