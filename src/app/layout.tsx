import type { Metadata, Viewport } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { ClerkProvider, Show, UserButton } from '@clerk/nextjs';
import './globals.css';

export const metadata: Metadata = {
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
          <header className="sticky top-0 z-10 flex items-center justify-between border-b border-neutral-100 bg-white/90 px-4 py-3 backdrop-blur">
            <Link href="/" className="text-lg font-bold tracking-tight">LOOQSY</Link>
            <nav className="flex items-center gap-4 text-sm">
              <Link href="/looks">Looks</Link>
              <Suspense fallback={null}>
              <Show when="signed-in">
                <Link href="/book">LOOQ BOOK</Link>
                <Link href="/bookings">Bookings</Link>
                <UserButton />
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
        </body>
      </html>
    </ClerkProvider>
  );
}
