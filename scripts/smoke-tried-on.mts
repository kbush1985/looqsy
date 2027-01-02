// Smoke test for the public "tried on" count. Uses a throwaway local database.
// Run: npx tsx --conditions=react-server --env-file=.env scripts/smoke-tried-on.mts
import assert from 'node:assert/strict';
import { inArray } from 'drizzle-orm';
import { db, schema as s } from '../src/db/index.ts';
import { deleteAccount, deletePhotos } from '../src/lib/deletion.ts';
import { triedOnCounts } from '../src/lib/tried-on.ts';

if (!/@(localhost|127\.0\.0\.1)[:/]/.test(process.env.DATABASE_URL ?? '') || process.env.STORAGE_DRIVER === 's3') {
  throw new Error('This test deletes accounts: run it only against a local database and local storage.');
}
const run = `smoke${Date.now()}`;
const [stylist, a, b] = ['stylist', 'a', 'b'].map((n) => `${run}_${n}`);
await db.insert(s.users).values([stylist, a, b].map((id) => ({ id })));
const [p] = await db.insert(s.producers).values({ userId: stylist, slug: run, displayName: 'Stylist' }).returning();
const [look, other, untried] = await db.insert(s.looks).values(['Look', 'Other', 'Untried'].map((title) => ({ producerId: p.id, title, imageKey: 'none' }))).returning();
async function tryOn(userId: string, lookId: string, ...statuses: ('queued' | 'running' | 'succeeded' | 'failed')[]) {
  const [selfie] = await db.insert(s.selfies).values({ userId, consentAt: new Date() }).returning();
  await db.insert(s.tryons).values(statuses.map((status) => ({ userId, selfieId: selfie.id, lookId, status })));
}
const counts = async () => { const m = await triedOnCounts([look.id, other.id, untried.id]); return [look, other, untried].map((l) => m.get(l.id)); };

assert.equal((await triedOnCounts([])).size, 0);
await tryOn(a, look.id, 'succeeded', 'succeeded', 'failed');
await tryOn(b, look.id, 'succeeded', 'queued', 'running');
await tryOn(b, other.id, 'succeeded');
await tryOn(stylist, look.id, 'succeeded');
assert.deepEqual(await counts(), [3, 1, undefined], 'finished try-ons by others count, each time');
await deletePhotos(a);
assert.deepEqual(await counts(), [3, 1, undefined], 'deleting photos keeps the count');
await deleteAccount(a, async () => {});
assert.deepEqual(await counts(), [1, 1, undefined], 'deleting an account removes its try-ons');

await db.delete(s.users).where(inArray(s.users.id, [stylist, b]));
console.log('all passed');
process.exit(0);
