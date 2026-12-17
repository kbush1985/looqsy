'use client';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

// Re-renders the server page every `ms` while a job is still running.
export function AutoRefresh({ ms = 2000 }: { ms?: number }) {
  const router = useRouter();
  useEffect(() => {
    const t = setInterval(() => router.refresh(), ms);
    return () => clearInterval(t);
  }, [router, ms]);
  return null;
}
