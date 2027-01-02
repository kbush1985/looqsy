'use server';
import { eq } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { db, schema } from '@/db';
import { requireUser } from '@/lib/auth';
import { storage } from '@/lib/storage';
import { runpodApi } from '@/lib/engine/runpod';
import { unsafeTryonWords } from '@/lib/tryon-text';
import type { ActionState } from '@/components/action-form';

// Try-on setup for catalogue looks (decisions 10-12). Each look needs a hair-only reference made from
// its photo and a written description, both checked by a person before clients can try it on.

const id = (fd: FormData) => z.uuid().parse(fd.get('id'));
// How the worker cuts the hair out; see workers/tryon/prep.py.
const refMode = z.enum(['scored', 'tight', 'hairline']);
const done = () => revalidatePath('/admin/looks');

export async function saveLookText(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireUser(['admin']);
  const text = (k: string) => String(fd.get(k) ?? '').trim().slice(0, 1000) || null;
  const unsafe = unsafeTryonWords(text('description'), text('extra'));
  if (unsafe) return { error: `Not saved. Take out “${unsafe}”. Words about the body or clothes can make the try-on change what the client is wearing. Describe only the hair.` };
  // Changing what the model is told needs a fresh check, so it clears the approval.
  await db.update(schema.looks).set({
    tryonDescription: text('description'), tryonExtra: text('extra'), tryonTouchup: fd.get('touchup') === 'on', hairRefApprovedAt: null,
  }).where(eq(schema.looks.id, id(fd)));
  done();
  return { ok: true };
}

// Asks the RunPod worker to cut the hair out of the look photo and grey everything else.
// runsync waits up to about a minute; after a cold start the job may still be running, so
// the page offers "Check again" until it's done.
export async function prepareHairRef(fd: FormData) {
  await requireUser(['admin']);
  const lookId = id(fd);
  const look = await db.query.looks.findFirst({ where: eq(schema.looks.id, lookId) });
  if (!look) return;
  const key = `looks/hairref-${lookId}-${Date.now()}.png`;
  const job = await runpodApi.runsync({
    action: 'prepare_look',
    look_url: await storage.signedUrl(look.imageKey, 1800),
    upload_url: await storage.signedPutUrl(key, 'image/png', 1800),
    mode: refMode.catch('scored').parse(fd.get('mode')),
  });
  await db.update(schema.looks).set({ hairRefKey: key, hairRefJobId: job.id, hairRefApprovedAt: null }).where(eq(schema.looks.id, lookId));
  if (look.hairRefKey) await storage.remove(look.hairRefKey); // the remade reference replaces it
  await settle(lookId, job);
  done();
}

export async function checkHairRef(fd: FormData) {
  await requireUser(['admin']);
  const lookId = id(fd);
  const look = await db.query.looks.findFirst({ where: eq(schema.looks.id, lookId) });
  if (look?.hairRefJobId) await settle(lookId, await runpodApi.status(look.hairRefJobId));
  done();
}

async function settle(lookId: string, job: Awaited<ReturnType<typeof runpodApi.status>>) {
  if (job.status === 'IN_QUEUE' || job.status === 'IN_PROGRESS') return;
  const ok = job.status === 'COMPLETED' && job.output?.uploaded && !job.output.error;
  await db.update(schema.looks).set(ok ? { hairRefJobId: null } : { hairRefJobId: null, hairRefKey: null }).where(eq(schema.looks.id, lookId));
}

export async function setHairRefApproved(fd: FormData) {
  await requireUser(['admin']);
  const approve = fd.get('approve') === 'true';
  const look = await db.query.looks.findFirst({ where: eq(schema.looks.id, id(fd)) });
  if (!look) return;
  if (approve && (!look.hairRefKey || look.hairRefJobId || !look.tryonDescription)) return; // nothing to approve yet
  if (approve && unsafeTryonWords(look.tryonDescription, look.tryonExtra)) return; // the page says what to take out
  await db.update(schema.looks).set({ hairRefApprovedAt: approve ? new Date() : null }).where(eq(schema.looks.id, look.id));
  done();
}
