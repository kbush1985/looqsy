import 'server-only';
import { eq, sql } from 'drizzle-orm';
import { db, schema } from '@/db';
import { storage } from '@/lib/storage';
import { getProvider } from '@/lib/engine';
import { track } from '@/lib/events';

const MAX_ATTEMPTS = 2;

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
  try {
    if (!selfie?.imageKey || selfie.deletedAt) throw new Error('Selfie no longer available');
    if (!look || look.hidden) throw new Error('Look no longer available');
    const [s, l] = await Promise.all([storage.get(selfie.imageKey), storage.get(look.imageKey)]);
    const out = await provider.run({
      selfie: { url: await storage.signedUrl(selfie.imageKey), bytes: s.body, contentType: s.contentType },
      look: { url: await storage.signedUrl(look.imageKey), bytes: l.body, contentType: l.contentType, attributes: look.attributes },
    });
    const resultKey = await storage.put('results', out.image, out.contentType);
    await db.update(schema.tryons).set({
      status: 'succeeded', resultKey, provider: provider.name, model: out.model, error: null, finishedAt: new Date(),
    }).where(eq(schema.tryons.id, id));
    await db.insert(schema.generationLedger).values({
      tryonId: id, provider: provider.name, model: out.model, succeeded: true, costMicros: out.costMicros ?? null, latencyMs: Date.now() - started,
    });
    await track('tryon_succeeded', t.userId, { tryonId: id, lookId: t.lookId, latencyMs: Date.now() - started });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    const retry = t.attempts < MAX_ATTEMPTS && !/no longer available/.test(msg);
    await db.update(schema.tryons).set({
      status: retry ? 'queued' : 'failed', error: msg, provider: provider.name, finishedAt: retry ? null : new Date(),
    }).where(eq(schema.tryons.id, id));
    await db.insert(schema.generationLedger).values({
      tryonId: id, provider: provider.name, model: process.env.REPLICATE_MODEL ?? provider.name, succeeded: false, latencyMs: Date.now() - started,
    });
    if (!retry) await track('tryon_failed', t.userId, { tryonId: id, error: msg });
  }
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
  // Recover jobs stuck in "running" (worker crashed) after 10 minutes.
  await db.execute(sql`update tryons set status = 'queued' where status = 'running' and started_at < now() - interval '10 minutes'`);
  return n;
}
