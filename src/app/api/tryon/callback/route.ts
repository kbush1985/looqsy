import { after, NextResponse, type NextRequest } from 'next/server';
import { runQueue, syncTryon, verifyCallback } from '@/lib/jobs';

export const maxDuration = 60;

// RunPod calls this when a try-on job finishes (decision 12). The body isn't trusted:
// the signed URL says which try-on it is, and syncTryon asks RunPod for the real result.
export async function POST(req: NextRequest) {
  const id = req.nextUrl.searchParams.get('id') ?? '';
  const sig = req.nextUrl.searchParams.get('sig') ?? '';
  if (!/^[0-9a-f-]{36}$/.test(id) || !verifyCallback(id, sig)) return new NextResponse('Forbidden', { status: 403 });
  const status = await syncTryon(id);
  if (status === 'queued') after(() => runQueue(50_000)); // failed but retryable: resubmit
  return NextResponse.json({ status });
}
