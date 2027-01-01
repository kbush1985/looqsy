import 'server-only';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { and, eq, isNotNull, lt, sql } from 'drizzle-orm';
import { db, schema } from '@/db';
import { storage } from '@/lib/storage';
import { getProvider, isAsync, type AsyncTryOnProvider } from '@/lib/engine';
import { track } from '@/lib/events';
import { asksForBareSkin } from '@/lib/tryon-text';

const MAX_ATTEMPTS = 2;

// Where a queue-based provider uploads each attempt.
const attemptKey = (id: string, attempt: number) => `results/${id}-${attempt}.png`;

// Every file a try-on may have left in storage, including attempts that were retried.
export function tryonResultKeys(t: { id: string; attempts: number; resultKey: string | null }) {
  return [t.resultKey, ...Array.from({ length: t.attempts }, (_, i) => attemptKey(t.id, i + 1))];
}

// Best effort: if the provider can't stop the job, its result is thrown away when it arrives.
export async function cancelJob(jobId: string) {
  const provider = getProvider();
  if (!isAsync(provider)) return;
  try { await provider.cancel(jobId); } catch (e) { console.error('cancel failed', jobId, e); }
}

// A result can arrive after the person deleted their photos or account. Nothing may be kept then.
async function discardLateResult(id: string) {
  const t = await db.query.tryons.findFirst({ where: eq(schema.tryons.id, id) });
  if (t && (t.resultKey || t.status !== 'failed')) return;
  await Promise.all(tryonResultKeys(t ?? { id, attempts: MAX_ATTEMPTS, resultKey: null }).map((k) => k && storage.remove(k)));
}

// Claims one queued try-on with SKIP LOCKED so several workers can run safely.
async function claim() {
  const rows = await db.execute<{ id: string }>(sql`
    update tryons set status = 'running', started_at = now(), attempts = attempts + 1
    where id = (
      select id from tryons where status = 'queued' order by created_at
      for update skip locked limit 1
    )
    returning id`);
  return rows[0]?.id ?? null;
}

async function processOne(id: string) {
  const t = await db.query.tryons.findFirst({ where: eq(schema.tryons.id, id) });
  if (!t) return;
  const selfie = await db.query.selfies.findFirst({ where: eq(schema.selfies.id, t.selfieId) });
  const look = await db.query.looks.findFirst({ where: eq(schema.looks.id, t.lookId) });
  const provider = getProvider();
  const started = Date.now();
  // Only while still running: the person may have deleted their photos or account in the meantime.
  const mine = and(eq(schema.tryons.id, id), eq(schema.tryons.status, 'running'));
  try {
    if (!selfie?.imageKey || selfie.deletedAt) throw new Error('Selfie no longer available');
    if (!look || look.hidden) throw new Error('Look no longer available');
    if (isAsync(provider)) {
      // Queue-based provider: submit and return. The result arrives via /api/tryon/callback or syncTryon.
      if (!look.hairRefKey || !look.hairRefApprovedAt || !look.tryonDescription) {
        throw new Error('Look not ready for try-on');
      }
      if (asksForBareSkin(look.tryonDescription, look.tryonExtra)) throw new Error('Look not ready for try-on: its description mentions bare skin');
      const ttl = 1800; // covers a cold start plus queueing
      const resultKey = attemptKey(id, t.attempts);
      const [selfieUrl, hairRefUrl, uploadUrl] = await Promise.all([
        storage.signedUrl(selfie.imageKey, ttl),
        storage.signedUrl(look.hairRefKey, ttl),
        storage.signedPutUrl(resultKey, 'image/png', ttl),
      ]);
      const jobId = await provider.submit({
        selfieUrl, hairRefUrl, uploadUrl,
        description: look.tryonDescription, extra: look.tryonExtra, touchup: look.tryonTouchup,
        webhookUrl: callbackUrl(id),
      });
      const kept = await db.update(schema.tryons).set({ externalJobId: jobId, provider: provider.name, error: null }).where(mine).returning({ id: schema.tryons.id });
      if (!kept.length) await cancelJob(jobId);
      return;
    }
    const [s, l] = await Promise.all([storage.get(selfie.imageKey), storage.get(look.imageKey)]);
    const out = await provider.run({
      selfie: { url: await storage.signedUrl(selfie.imageKey), bytes: s.body, contentType: s.contentType },
      look: { url: await storage.signedUrl(look.imageKey), bytes: l.body, contentType: l.contentType, attributes: look.attributes },
    });
    const resultKey = await storage.put('results', out.image, out.contentType);
    const kept = await db.update(schema.tryons).set({
      status: 'succeeded', resultKey, provider: provider.name, model: out.model, error: null, finishedAt: new Date(),
    }).where(mine).returning({ id: schema.tryons.id });
    if (!kept.length) { await storage.remove(resultKey); return; }
    await db.insert(schema.generationLedger).values({
      tryonId: id, provider: provider.name, model: out.model, succeeded: true, costMicros: out.costMicros ?? null, latencyMs: Date.now() - started,
    });
    await track('tryon_succeeded', t.userId, { tryonId: id, lookId: t.lookId, latencyMs: Date.now() - started });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    const retry = t.attempts < MAX_ATTEMPTS && !/no longer available|not ready/.test(msg);
    const kept = await db.update(schema.tryons).set({
      status: retry ? 'queued' : 'failed', error: msg, provider: provider.name, finishedAt: retry ? null : new Date(),
    }).where(mine).returning({ id: schema.tryons.id });
    if (!kept.length) return;
    await db.insert(schema.generationLedger).values({
      tryonId: id, provider: provider.name, model: process.env.REPLICATE_MODEL ?? provider.name, succeeded: false, latencyMs: Date.now() - started,
    });
    if (!retry) await track('tryon_failed', t.userId, { tryonId: id, error: msg });
  }
}

// Webhook URL for one try-on, signed so only RunPod (which we hand it to) can trigger a sync.
const callbackSig = (id: string) => createHmac('sha256', process.env.TRYON_CALLBACK_SECRET ?? '').update(id).digest('hex');
function callbackUrl(id: string) {
  if (!process.env.TRYON_CALLBACK_SECRET || !process.env.APP_URL) return undefined; // falls back to status checks
  return `${process.env.APP_URL.replace(/\/$/, '')}/api/tryon/callback?id=${id}&sig=${callbackSig(id)}`;
}
export function verifyCallback(id: string, sig: string) {
  if (!process.env.TRYON_CALLBACK_SECRET) return false;
  const a = Buffer.from(callbackSig(id)), b = Buffer.from(sig);
  return a.length === b.length && timingSafeEqual(a, b);
}

// Asks the provider about a submitted try-on and records the outcome. Safe to call repeatedly
// and concurrently (webhook, page fallback, queue run): only the first finisher writes.
export async function syncTryon(id: string) {
  const t = await db.query.tryons.findFirst({ where: eq(schema.tryons.id, id) });
  if (!t || t.status === 'failed') { await discardLateResult(id); return t?.status ?? null; }
  if (t.status !== 'running' || !t.externalJobId) return t.status;
  const provider = getProvider();
  if (!isAsync(provider)) return t.status;
  let s: Awaited<ReturnType<AsyncTryOnProvider['check']>>;
  try {
    s = await provider.check(t.externalJobId);
  } catch (e) {
    // RunPod keeps finished jobs for 30 minutes; after that the job is gone, so treat it as lost.
    const old = t.startedAt && Date.now() - t.startedAt.getTime() > 30 * 60_000;
    if (!old) return t.status;
    s = { state: 'failed', error: e instanceof Error ? e.message : String(e), retryable: true };
  }
  if (s.state === 'pending') return t.status;
  const latencyMs = t.startedAt ? Date.now() - t.startedAt.getTime() : null;
  const mine = and(eq(schema.tryons.id, id), eq(schema.tryons.status, 'running'), eq(schema.tryons.externalJobId, t.externalJobId));
  if (s.state === 'succeeded') {
    const done = await db.update(schema.tryons).set({
      status: 'succeeded', resultKey: attemptKey(id, t.attempts), model: s.model, error: null, finishedAt: new Date(),
    }).where(mine).returning({ id: schema.tryons.id });
    if (!done.length) { await discardLateResult(id); return 'succeeded'; }
    await db.insert(schema.generationLedger).values({
      tryonId: id, provider: provider.name, model: s.model, succeeded: true, costMicros: s.costMicros ?? null, latencyMs,
    });
    await track('tryon_succeeded', t.userId, { tryonId: id, lookId: t.lookId, latencyMs });
    return 'succeeded';
  }
  const retry = s.retryable && t.attempts < MAX_ATTEMPTS;
  const done = await db.update(schema.tryons).set({
    status: retry ? 'queued' : 'failed', error: s.error, externalJobId: null, finishedAt: retry ? null : new Date(),
  }).where(mine).returning({ id: schema.tryons.id });
  if (!done.length) return null;
  await db.insert(schema.generationLedger).values({ tryonId: id, provider: provider.name, model: provider.name, succeeded: false, latencyMs });
  if (!retry) await track('tryon_failed', t.userId, { tryonId: id, error: s.error });
  return retry ? 'queued' : 'failed';
}

// Page fallback for a missed webhook: checks a try-on that has been running for 20 s or more,
// and resubmits it if it failed in a retryable way.
export async function syncStaleTryon(id: string) {
  const t = await db.query.tryons.findFirst({ where: eq(schema.tryons.id, id), columns: { startedAt: true } });
  if (!t?.startedAt || Date.now() - t.startedAt.getTime() < 20_000) return;
  if ((await syncTryon(id)) === 'queued') await runQueue(50_000);
}

// Drains the queue for up to `budgetMs`. Called after a try-on is requested and by the /api/jobs/run cron.
export async function runQueue(budgetMs = 50_000) {
  const until = Date.now() + budgetMs;
  let n = 0;
  while (Date.now() < until) {
    const id = await claim();
    if (!id) break;
    await processOne(id);
    n++;
  }
  // Catch up on submitted jobs whose webhook hasn't arrived (missed or not configured).
  const waiting = await db.query.tryons.findMany({
    where: and(eq(schema.tryons.status, 'running'), isNotNull(schema.tryons.externalJobId), lt(schema.tryons.startedAt, new Date(Date.now() - 30_000))),
    columns: { id: true }, limit: 20,
  });
  for (const w of waiting) {
    if (Date.now() > until) break;
    await syncTryon(w.id);
  }
  // Recover in-app jobs stuck in "running" (worker crashed) after 10 minutes.
  await db.execute(sql`update tryons set status = 'queued' where status = 'running' and external_job_id is null and started_at < now() - interval '10 minutes'`);
  return n;
}
