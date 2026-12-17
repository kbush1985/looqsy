// Smoke test: queue a try-on with the mock provider and drain it.
// Run: npx tsx --conditions=react-server --env-file=.env scripts/smoke-queue.mts
import { eq } from 'drizzle-orm';
import { db, schema } from '../src/db/index.ts';
import { storage } from '../src/lib/storage/index.ts';
import { runQueue } from '../src/lib/jobs.ts';

const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
const uid = `smoke_${Date.now()}`;
await db.insert(schema.users).values([{ id: uid, role: 'client' }, { id: uid + '_p', role: 'producer' }]);
const [p] = await db.insert(schema.producers).values({ userId: uid + '_p', slug: uid, displayName: 'Smoke Stylist' }).returning();
const [look] = await db.insert(schema.looks).values({ producerId: p.id, title: 'Test look', imageKey: await storage.put('looks', png, 'image/png') }).returning();
const [selfie] = await db.insert(schema.selfies).values({ userId: uid, imageKey: await storage.put('selfies', png, 'image/png'), consentAt: new Date() }).returning();
const [t] = await db.insert(schema.tryons).values({ userId: uid, selfieId: selfie.id, lookId: look.id }).returning();
console.log('processed', await runQueue(20_000));
const done = await db.query.tryons.findFirst({ where: eq(schema.tryons.id, t.id) });
console.log(done?.status, done?.resultKey, done?.model);
const ledger = await db.select().from(schema.generationLedger).where(eq(schema.generationLedger.tryonId, t.id));
console.log('ledger rows', ledger.length, ledger[0]?.succeeded);
await db.delete(schema.users).where(eq(schema.users.id, uid));
await db.delete(schema.users).where(eq(schema.users.id, uid + '_p'));
process.exit(done?.status === 'succeeded' ? 0 : 1);
