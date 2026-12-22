import Link from 'next/link';
import { isPublic } from '@/lib/producers';

// A stylist's name, linked to their page unless that page is hidden (rejected, or the stylist left).
export function StylistLink({ p, className }: { p: { slug: string; displayName: string; verification: 'self_reported' | 'verified' | 'rejected'; approvedAt: Date | null }; className?: string }) {
  return isPublic(p) ? <Link href={`/s/${p.slug}`} className={className}>{p.displayName}</Link> : <>{p.displayName}</>;
}
