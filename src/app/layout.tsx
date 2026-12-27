import type { Metadata, Viewport } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { ClerkProvider, Show, UserButton } from '@clerk/nextjs';
import { LooksLink } from '@/components/looks-link';
import { StudioLink } from '@/components/studio-link';
import { CONTACT_EMAIL } from '@/lib/legal';
import './globals.css';

export const metadata: Metadata = {
  metadataBase: new URL(process.env.APP_URL ?? 'https://looqsy.ai'),
  title: 'LOOQSY',
  description: 'See the look. Find the artist. Book it.',
  manifest: '/manifest.webmanifest',
};
export const viewport: Viewport = { themeColor: '#7c3aed', width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <ClerkProvider>
      <html lang="en">
        <body className="min-h-dvh bg-white text-neutral-900 antialiased">
          <header className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-neutral-100 bg-white/90 px-4 py-3 backdrop-blur">
            <Link href="/" className="text-lg font-bold tracking-tight">LOOQSY</Link>
            <nav className="flex items-center gap-2.5 whitespace-nowrap text-xs sm:gap-4 sm:text-sm">
              <Suspense fallback={null}><LooksLink /></Suspense>
              <Suspense fallback={null}>
              <Show when="signed-in">
                <Suspense fallback={null}><StudioLink /></Suspense>
                <Link href="/book">LOOQ BOOK</Link>
                <Link href="/bookings">Bookings</Link>
                <UserButton userProfileProps={{ appearance: { elements: { profileSection__danger: { display: 'none' } } } }} />
              </Show>
              <Show when="signed-out">
                <Link href="/sign-in" className="rounded-full bg-violet-600 px-3 py-1.5 text-white">Sign in</Link>
              </Show>
              </Suspense>
            </nav>
          </header>
          <main className="mx-auto w-full max-w-3xl px-4 py-6">
            <Suspense fallback={<p className="text-neutral-400">Loading…</p>}>{children}</Suspense>
          </main>
          <footer className="mx-auto flex w-full max-w-3xl flex-wrap gap-x-4 gap-y-1 border-t border-neutral-100 px-4 py-6 text-xs text-neutral-500">
            <Link href="/privacy" className="underline">Privacy Policy</Link>
            <Link href="/terms" className="underline">Terms of Service</Link>
            <a href={`mailto:${CONTACT_EMAIL}`} className="underline">{CONTACT_EMAIL}</a>
          </footer>
        </body>
      </html>
    </ClerkProvider>
  );
}
