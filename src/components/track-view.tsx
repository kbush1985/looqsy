'use client';
import { useEffect } from 'react';

// Records a page-view funnel event once per mount. Server rendering can run a page more than once,
// so views are logged from the browser instead.
export function TrackView({ name, props }: { name: 'producer_viewed' | 'share_link_opened' | 'look_viewed'; props: Record<string, string | null> }) {
  const key = JSON.stringify([name, props]);
  useEffect(() => {
    fetch('/api/track', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: key, keepalive: true }).catch(() => {});
  }, [key]);
  return null;
}
