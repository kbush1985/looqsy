import { NextRequest } from 'next/server';
import { runQueue } from '@/lib/jobs';

export const maxDuration = 60;

// Cron entry point: drains queued try-ons. Requires `Authorization: Bearer $CRON_SECRET`.
export async function POST(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get('authorization') !== `Bearer ${secret}`) return new Response('Unauthorized', { status: 401 });
  const processed = await runQueue(50_000);
  return Response.json({ processed });
}
export const GET = POST;
