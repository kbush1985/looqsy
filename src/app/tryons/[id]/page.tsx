import Link from 'next/link';
import { notFound } from 'next/navigation';
import { after } from 'next/server';
import { and, eq } from 'drizzle-orm';
import { db, schema } from '@/db';
import { requireUser } from '@/lib/auth';
import { isPublic } from '@/lib/producers';
import { storage } from '@/lib/storage';
import { syncStaleTryon } from '@/lib/jobs';
import { AutoRefresh } from '@/components/auto-refresh';
import { FullScreenPhotos } from '@/components/full-screen-photos';
import { TryonReveal } from '@/components/tryon-reveal';
import { StylistLink } from '@/components/stylist-link';
import { rateTryon, retryTryon, saveToBook } from '../actions';

export default async function TryonPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const user = await requireUser();
  const t = await db.query.tryons.findFirst({ where: and(eq(schema.tryons.id, id), eq(schema.tryons.userId, user.id)) });
  if (!t) notFound();
  const look = await db.query.looks.findFirst({ where: eq(schema.looks.id, t.lookId) });
  const producer = look && await db.query.producers.findFirst({ where: eq(schema.producers.id, look.producerId) });
  const saved = await db.query.looqbookEntries.findFirst({ where: and(eq(schema.looqbookEntries.tryonId, t.id), eq(schema.looqbookEntries.userId, user.id)) });
  const pending = t.status === 'queued' || t.status === 'running';
  // The client's own photo sits behind the waiting animation. It may have been deleted or replaced since.
  const selfie = pending ? await db.query.selfies.findFirst({ where: and(eq(schema.selfies.id, t.selfieId), eq(schema.selfies.userId, user.id)) }) : null;
  const [selfieUrl, resultUrl, lookUrl] = await Promise.all([
    selfie?.imageKey ? storage.signedUrl(selfie.imageKey) : null,
    t.resultKey ? storage.signedUrl(t.resultKey) : null,
    look?.imageKey ? storage.signedUrl(look.imageKey) : null,
  ]);
  // Fallback for a missed RunPod webhook: while the client watches, check the job ourselves.
  if (t.status === 'running' && t.externalJobId) after(() => syncStaleTryon(t.id));

  // Full screen shows whichever of the two pictures exist, the client's own first.
  const photos = [
    ...(resultUrl ? [{ url: resultUrl, label: 'You', alt: 'You with this look' }] : []),
    ...(lookUrl ? [{ url: lookUrl, label: 'Original', alt: look?.title ?? 'The original look' }] : []),
  ];

  return (
    <div className="space-y-5">
      {pending && <AutoRefresh />}
      <h1 className="text-2xl font-bold">{look?.title ?? 'Your try-on'}</h1>
      <div className="grid grid-cols-2 gap-3">
        <figure className="space-y-1">
          <div className="relative">
            <TryonReveal key={t.id} pending={pending} selfieUrl={selfieUrl} resultUrl={resultUrl} />
            {resultUrl && <FullScreenPhotos photos={photos} start={0} />}
          </div>
          <figcaption className="text-xs text-neutral-500">You</figcaption>
        </figure>
        <figure className="space-y-1">
          {lookUrl && (
            <div className="relative">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={lookUrl} alt={look?.title} className="aspect-[3/4] w-full rounded-xl object-cover" />
              <FullScreenPhotos photos={photos} start={photos.length - 1} />
            </div>
          )}
          <figcaption className="text-xs text-neutral-500">{producer ? <>Original by <StylistLink p={producer} className="underline" /></> : 'Original'}</figcaption>
        </figure>
      </div>

      {t.status === 'succeeded' && (
        <div className="space-y-3">
          <div className="flex items-center gap-2 text-sm">
            <span className="text-neutral-600">Does this look like you?</span>
            {[1, -1].map((r) => (
              <form key={r} action={rateTryon}>
                <input type="hidden" name="id" value={t.id} /><input type="hidden" name="rating" value={r} />
                <button aria-label={r === 1 ? 'Yes' : 'No'} className={`rounded-full border px-3 py-1 ${t.rating === r ? 'border-violet-600 bg-violet-600 text-white' : 'border-neutral-300'}`}>{r === 1 ? '👍' : '👎'}</button>
              </form>
            ))}
          </div>
          {producer && !isPublic(producer) && saved ? (
            <p className="text-center text-sm text-neutral-600">Saved. This stylist is no longer taking requests on LOOQSY.</p>
          ) : saved ? (
            <Link href={`/request/${saved.id}`} className="block rounded-full bg-violet-600 px-4 py-3 text-center font-medium text-white">Saved · Request this look from {producer?.displayName ?? 'the stylist'}</Link>
          ) : (
            <form action={saveToBook}><input type="hidden" name="id" value={t.id} /><button className="w-full rounded-full bg-violet-600 px-4 py-3 font-medium text-white">Save to LOOQ BOOK</button></form>
          )}
        </div>
      )}
      {(t.status === 'succeeded' || t.status === 'failed') && look && !look.hidden && producer && isPublic(producer) && (
        <form action={retryTryon}><input type="hidden" name="id" value={t.id} /><button className="w-full rounded-full border border-neutral-300 px-4 py-2 text-sm">Try again</button></form>
      )}
    </div>
  );
}
