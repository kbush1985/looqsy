import { auth } from '@clerk/nextjs/server';
import { z } from 'zod';
import { track } from '@/lib/events';

// Only view events can be logged from the browser; everything else is logged server-side where it happens.
const body = z.tuple([z.enum(['producer_viewed', 'share_link_opened', 'look_viewed']), z.record(z.string(), z.string().max(100).nullable())]);

export async function POST(req: Request) {
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return new Response(null, { status: 400 });
  const { userId } = await auth();
  await track(parsed.data[0], userId, parsed.data[1]);
  return new Response(null, { status: 204 });
}
