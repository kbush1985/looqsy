'use server';
import { and, count, eq, gt } from 'drizzle-orm';
import { redirect } from 'next/navigation';
import { after } from 'next/server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { db, schema } from '@/db';
import { getAppUser, requireUser } from '@/lib/auth';
import { enlargeSmallSelfie, readImage } from '@/lib/images';
import { storage } from '@/lib/storage';
import { SELFIE_CONSENT } from '@/lib/consent';
import { currentSelfie, visibleLook } from '@/lib/looks';
import { runQueue } from '@/lib/jobs';
import { getProvider, isAsync } from '@/lib/engine';
import { track } from '@/lib/events';
import type { ActionState } from '@/components/action-form';

const DAILY_LIMIT = Number(process.env.TRYON_DAILY_LIMIT ?? 20);

async function enqueue(userId: string, selfieId: string, lookId: string) {
  const [{ n }] = await db.select({ n: count() }).from(schema.tryons)
    .where(and(eq(schema.tryons.userId, userId), gt(schema.tryons.createdAt, new Date(Date.now() - 86_400_000))));
  if (n >= DAILY_LIMIT) throw new Error(`You've reached today's limit of ${DAILY_LIMIT} try-ons. Please come back tomorrow.`);
  if (isAsync(getProvider())) {
    // The RunPod model needs a checked hair-only reference for the look (admin → Look try-on setup).
    const look = await db.query.looks.findFirst({ where: eq(schema.looks.id, lookId), columns: { hairRefApprovedAt: true } });
    if (!look?.hairRefApprovedAt) throw new Error('This look isn’t ready to try on yet. Please try another look.');
  }
  const [t] = await db.insert(schema.tryons).values({ userId, selfieId, lookId }).returning();
  await track('tryon_requested', userId, { tryonId: t.id, lookId });
  after(() => runQueue(55_000));
  return t.id;
}

// Upload a selfie (with explicit consent) and start a try-on of the given look.
export async function uploadSelfieAndTry(_: ActionState, fd: FormData): Promise<ActionState> {
  let id: string;
  try {
    const user = await requireUser();
    const lookId = z.uuid().parse(fd.get('lookId'));
    // The checkbox sends the wording that was on screen, so a page opened before a wording change can't record the new text.
    const consent = fd.get('consent');
    if (!consent) return { error: 'Please agree to how your photo is used before uploading.' };
    if (consent !== SELFIE_CONSENT) return { error: 'We’ve updated how we describe the use of your photo. Please reload this page and read it before uploading.' };
    if (!(await visibleLook(lookId))) return { error: 'This look is no longer available.' };
    const img = await enlargeSmallSelfie(await readImage(fd.get('photo')));
    // One active selfie per person: retire the previous one.
    const prev = await currentSelfie(user.id);
    const imageKey = await storage.put('selfies', img.body, img.contentType);
    const [selfie] = await db.insert(schema.selfies).values({ userId: user.id, imageKey, consentAt: new Date(), consentText: SELFIE_CONSENT }).returning();
    if (prev?.imageKey) {
      await db.update(schema.selfies).set({ deletedAt: new Date(), imageKey: null }).where(eq(schema.selfies.id, prev.id));
      await storage.remove(prev.imageKey);
    }
    await track('selfie_uploaded', user.id, {});
    id = await enqueue(user.id, selfie.id, lookId);
  } catch (e) {
    if (e instanceof Error && !('digest' in e)) return { error: e.message };
    throw e;
  }
  redirect(`/tryons/${id}`);
}

// Start a try-on with the selfie already on file.
export async function tryWithCurrentSelfie(_: ActionState, fd: FormData): Promise<ActionState> {
  let id: string;
  try {
    const user = await requireUser();
    const lookId = z.uuid().parse(fd.get('lookId'));
    const selfie = await currentSelfie(user.id);
    if (!selfie?.imageKey) return { error: 'Please upload a photo first.' };
    if (!(await visibleLook(lookId))) return { error: 'This look is no longer available.' };
    id = await enqueue(user.id, selfie.id, lookId);
  } catch (e) {
    if (e instanceof Error && !('digest' in e)) return { error: e.message };
    throw e;
  }
  redirect(`/tryons/${id}`);
}

async function ownTryon(fd: FormData) {
  const user = await getAppUser();
  if (!user) redirect('/sign-in');
  const id = z.uuid().parse(fd.get('id'));
  const t = await db.query.tryons.findFirst({ where: and(eq(schema.tryons.id, id), eq(schema.tryons.userId, user.id)) });
  if (!t) throw new Error('Not found');
  return { user, t };
}

export async function rateTryon(fd: FormData) {
  const { user, t } = await ownTryon(fd);
  const rating = z.coerce.number().pipe(z.union([z.literal(1), z.literal(-1)])).parse(fd.get('rating'));
  await db.update(schema.tryons).set({ rating }).where(eq(schema.tryons.id, t.id));
  await track('tryon_rated', user.id, { tryonId: t.id, rating });
  revalidatePath(`/tryons/${t.id}`);
}

export async function saveToBook(fd: FormData) {
  const { user, t } = await ownTryon(fd);
  if (t.status !== 'succeeded') throw new Error('Only finished try-ons can be saved');
  const [row] = await db.insert(schema.looqbookEntries).values({ userId: user.id, tryonId: t.id }).onConflictDoNothing().returning();
  if (row) await track('looqbook_saved', user.id, { tryonId: t.id, lookId: t.lookId });
  revalidatePath(`/tryons/${t.id}`);
  revalidatePath('/book');
}

export async function retryTryon(fd: FormData) {
  const { user, t } = await ownTryon(fd);
  const selfie = await currentSelfie(user.id);
  if (!selfie?.imageKey) redirect(`/looks/${t.lookId}`);
  const id = await enqueue(user.id, selfie.id, t.lookId);
  redirect(`/tryons/${id}`);
}
