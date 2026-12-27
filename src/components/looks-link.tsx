'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

// The email signup page leaves this link out, so visitors from social media stay on the form.
export function LooksLink() {
  return usePathname() === '/join' ? null : <Link href="/looks">Looks</Link>;
}
