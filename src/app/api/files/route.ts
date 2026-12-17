import { NextRequest } from 'next/server';
import { storage, isLocalStorage, verifyLocal } from '@/lib/storage';

// Serves files for the local storage driver only, behind an expiring HMAC signature.
export async function GET(req: NextRequest) {
  if (!isLocalStorage) return new Response('Not found', { status: 404 });
  const p = req.nextUrl.searchParams;
  const key = p.get('key') ?? '', exp = Number(p.get('exp')), sig = p.get('sig') ?? '';
  if (!verifyLocal(key, exp, sig)) return new Response('Forbidden', { status: 403 });
  try {
    const f = await storage.get(key);
    return new Response(new Uint8Array(f.body), { headers: { 'Content-Type': f.contentType, 'Cache-Control': 'private, max-age=300' } });
  } catch {
    return new Response('Not found', { status: 404 });
  }
}
